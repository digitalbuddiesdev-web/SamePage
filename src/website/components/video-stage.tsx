"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OrbField } from "@/website/components/orb-field";
import { Sigil } from "@/website/components/sigil";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

type VeilLevel = "heavy" | "soft";

type SignalPayload =
  | { type: "hello"; from: string }
  | { type: "offer"; from: string; sdp: RTCSessionDescriptionInit }
  | { type: "answer"; from: string; sdp: RTCSessionDescriptionInit }
  | { type: "ice"; from: string; candidate: RTCIceCandidateInit }
  | { type: "bye"; from: string };

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export function VideoStage({
  roomId = null,
  strangerAlias = "Quiet Comet",
  typing = false,
  layout = "grid",
  mutualClear = false,
  messageCount = 0,
}: {
  roomId?: string | null;
  strangerAlias?: string;
  typing?: boolean;
  layout?: "grid" | "omegle-stack";
  mutualClear?: boolean;
  messageCount?: number;
}) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const channelRef = useRef<ReturnType<NonNullable<ReturnType<typeof createSupabaseClient>>["channel"]> | null>(null);
  const peerIdRef = useRef<string>("");

  const [camEnabled, setCamEnabled] = useState(false);
  const [remoteLive, setRemoteLive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [veil, setVeil] = useState<VeilLevel>("heavy");
  const [statusNote, setStatusNote] = useState("Camera starts off. Turn it on when you feel comfortable.");

  if (!peerIdRef.current && typeof crypto !== "undefined") {
    peerIdRef.current = crypto.randomUUID();
  }

  const sendSignal = useCallback((payload: SignalPayload) => {
    const channel = channelRef.current;
    if (!channel) return;
    void channel.send({
      type: "broadcast",
      event: "webrtc",
      payload,
    });
  }, []);

  const closePeer = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    pendingIceRef.current = [];
    setRemoteLive(false);
  }, []);

  const ensurePeer = useCallback(() => {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ type: "ice", from: peerIdRef.current, candidate: event.candidate.toJSON() });
      }
    };
    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
        setRemoteLive(true);
        setStatusNote("Live veiled video connected. Identities stay blurred until mutual reveal.");
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "disconnected" || pc.connectionState === "failed" || pc.connectionState === "closed") {
        setRemoteLive(false);
      }
    };
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        pc.addTrack(track, streamRef.current);
      }
    }
    pcRef.current = pc;
    return pc;
  }, [sendSignal]);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const supabase = createSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`webrtc:${roomId}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "webrtc" }, async ({ payload }) => {
        const msg = payload as SignalPayload | undefined;
        if (!msg || msg.from === peerIdRef.current) return;

        if (msg.type === "bye") {
          closePeer();
          setStatusNote("Stranger paused their veiled video.");
          return;
        }

        if (msg.type === "hello") {
          if (streamRef.current && peerIdRef.current > msg.from) {
            const pc = ensurePeer();
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendSignal({ type: "offer", from: peerIdRef.current, sdp: offer });
          }
          return;
        }

        if (msg.type === "offer") {
          const pc = ensurePeer();
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const candidate of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          }
          pendingIceRef.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({ type: "answer", from: peerIdRef.current, sdp: answer });
          return;
        }

        if (msg.type === "answer" && pcRef.current) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const candidate of pendingIceRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          }
          pendingIceRef.current = [];
          return;
        }

        if (msg.type === "ice") {
          const pc = pcRef.current;
          if (!pc || !pc.remoteDescription) {
            pendingIceRef.current.push(msg.candidate);
            return;
          }
          try {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch {
            // Ignore stale ICE candidates during renegotiation.
          }
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          sendSignal({ type: "hello", from: peerIdRef.current });
        }
      });

    channelRef.current = channel;

    return () => {
      sendSignal({ type: "bye", from: peerIdRef.current });
      channelRef.current = null;
      void supabase.removeChannel(channel);
      closePeer();
    };
  }, [roomId, closePeer, ensurePeer, sendSignal]);

  useEffect(() => {
    return () => {
      stopTracks();
      closePeer();
    };
  }, [stopTracks, closePeer]);

  async function toggleCamera() {
    if (camEnabled) {
      stopTracks();
      closePeer();
      sendSignal({ type: "bye", from: peerIdRef.current });
      setCamEnabled(false);
      setStatusNote("Camera paused. Audio and text remain available.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusNote("Camera preview is unavailable in this browser. Continue with text or audio.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: !micMuted });
      streamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setCamEnabled(true);
      if (roomId && channelRef.current) {
        const pc = ensurePeer();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({ type: "offer", from: peerIdRef.current, sdp: offer });
        setStatusNote("Veiled camera active. Waiting for stranger feed…");
      } else {
        setStatusNote("Veiled camera active. Your face stays blurred until mutual reveal.");
      }
    } catch {
      setStatusNote("Camera permission declined. You can keep chatting by text.");
    }
  }

  function toggleMic() {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
  }

  const progressiveBlur = mutualClear ? 0 : Math.max(4, 18 - Math.min(14, messageCount * 2));
  const unveilPct = mutualClear ? 100 : Math.min(85, Math.round((messageCount / 8) * 85));

  return (
    <section
      className={`video-stage ${layout === "omegle-stack" ? "is-omegle-stack" : ""}`}
      data-clear={mutualClear ? "true" : undefined}
      aria-label="Anonymous veiled video call"
    >
      <div className="video-grid">
        <div className="video-tile video-tile-stranger orb-stage">
          {remoteLive ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`video-self-feed ${mutualClear ? "veil-clear" : "veil-heavy"}`}
              style={{ filter: `blur(${progressiveBlur}px)` }}
            />
          ) : (
            <>
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className={`video-self-feed ${mutualClear ? "veil-clear" : "veil-heavy"}`}
                style={{ display: "none" }}
              />
              <video
                className="booth-character-feed"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Remote participant behind veil"
                style={{
                  filter: mutualClear
                    ? "blur(0px) saturate(1.06)"
                    : `blur(${progressiveBlur}px) brightness(0.84)`,
                }}
              >
                <source src="/art/Female-Animated-Character.mp4" type="video/mp4" />
              </video>
              {!mutualClear && progressiveBlur > 8 ? <OrbField mode="orbit" /> : null}
              <div className="video-stranger-avatar">
                <Sigil tone="rose" />
                <p className="video-tile-name">{strangerAlias}</p>
                <span className="meta">
                  {typing
                    ? "Typing a reply…"
                    : mutualClear
                      ? "Veil lifted · Clear feed"
                      : `Chemistry Un-Veil · ${unveilPct}%`}
                </span>
              </div>
            </>
          )}
          <span className="video-badge">
            {mutualClear ? "STRANGER · CLEAR" : `UN-VEIL ${unveilPct}%`}
          </span>
        </div>

        <div className="video-tile video-tile-you">
          {camEnabled ? (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`video-self-feed ${mutualClear ? "veil-clear" : `veil-${veil}`}`}
            />
          ) : (
            <div className="video-off-state">
              <video
                className="booth-character-feed"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Your character behind veil"
                style={{
                  filter: mutualClear
                    ? "blur(0px) saturate(1.06)"
                    : `blur(${progressiveBlur}px) brightness(0.68)`,
                  opacity: mutualClear ? 0.94 : 0.56,
                }}
              >
                <source src="/art/Male-Animated-Character.mp4" type="video/mp4" />
              </video>
              <Sigil tone="lantern" />
              <p className="video-tile-name">You</p>
              <span className="meta">{mutualClear ? "Veil lifted" : "Camera off"}</span>
            </div>
          )}
          <span className="video-badge">
            YOU · {mutualClear ? "CLEAR" : camEnabled ? (veil === "heavy" ? "HEAVY VEIL" : "SOFT VEIL") : "AUDIO / TEXT"}
          </span>
        </div>
      </div>

      <div className="video-controls-bar">
        <div className="video-controls-group">
          <button
            type="button"
            className={`lk-pill ${camEnabled ? "is-on" : "is-off"}`}
            aria-pressed={camEnabled}
            onClick={() => void toggleCamera()}
          >
            {camEnabled ? (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                <rect x="3" y="6" width="13" height="12" rx="2.5" />
                <path d="m16 10 5-3v10l-5-3v-4Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                <path d="m3 3 18 18M10.6 6H14a2 2 0 0 1 2 2v2.4M16 16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 1.1-1.78M16 10l5-3v10l-3.4-2.04" />
              </svg>
            )}
            <span>{camEnabled ? "Cam on" : "Cam off"}</span>
          </button>
          <button
            type="button"
            className={`lk-pill ${!micMuted ? "is-on" : "is-off"}`}
            aria-pressed={!micMuted}
            onClick={toggleMic}
          >
            {!micMuted ? (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                <path d="m3 3 18 18M9 9v2a3 3 0 0 0 5.12 2.12M15 9.34V6a3 3 0 0 0-5.94-.6" />
                <path d="M17 16.95A7 7 0 0 1 5 12m14 0a7 7 0 0 1-.11 1.23M12 19v2M9 21h6" />
              </svg>
            )}
            <span>{micMuted ? "Muted" : "Mic on"}</span>
          </button>
          {camEnabled ? (
            <button
              type="button"
              className="chip"
              aria-pressed={veil === "heavy"}
              onClick={() => setVeil((v) => (v === "heavy" ? "soft" : "heavy"))}
            >
              {veil === "heavy" ? "Veil: Heavy blur" : "Veil: Soft silhouette"}
            </button>
          ) : null}
        </div>
        <p className="meta" aria-live="polite">{statusNote}</p>
      </div>
    </section>
  );
}
