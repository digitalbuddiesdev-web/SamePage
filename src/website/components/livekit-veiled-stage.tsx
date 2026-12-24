"use client";

import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, type RemoteParticipant, type RemoteTrack } from "livekit-client";

type Props = {
  roomName: string;
  identity: string;
  displayName: string;
  partnerAlias: string;
  blurPx: number;
  unveiled?: boolean;
  onPartnerDisconnected?: () => void;
};

export function LiveKitVeiledStage({
  roomName,
  identity,
  displayName,
  partnerAlias,
  blurPx,
  unveiled = false,
  onPartnerDisconnected,
}: Props) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const roomRef = useRef<Room | null>(null);
  const onPartnerDisconnectedRef = useRef(onPartnerDisconnected);

  useEffect(() => {
    onPartnerDisconnectedRef.current = onPartnerDisconnected;
  }, [onPartnerDisconnected]);

  const [status, setStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [remoteSpeaking, setRemoteSpeaking] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  useEffect(() => {
    let active = true;
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });
    roomRef.current = room;

    const attachRemoteTrack = (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Video && remoteVideoRef.current) {
        track.attach(remoteVideoRef.current);
        setRemoteConnected(true);
      } else if (track.kind === Track.Kind.Audio && remoteAudioRef.current) {
        track.attach(remoteAudioRef.current);
      }
    };

    room
      .on(RoomEvent.TrackSubscribed, (track) => {
        attachRemoteTrack(track);
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach();
        if (track.kind === Track.Kind.Video) setRemoteConnected(false);
      })
      .on(RoomEvent.ParticipantConnected, () => {
        setRemoteConnected(true);
      })
      .on(RoomEvent.ParticipantDisconnected, () => {
        setRemoteConnected(false);
        onPartnerDisconnectedRef.current?.();
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const strangerSpeaking = speakers.some((s) => s.identity !== identity);
        setRemoteSpeaking(strangerSpeaking);
      })
      .on(RoomEvent.Disconnected, () => {
        if (active) setRemoteConnected(false);
      });

    async function connect() {
      try {
        const res = await fetch("/api/livekit/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ room: roomName, identity, name: displayName }),
        });
        const data = (await res.json()) as { token?: string; url?: string; error?: string };
        if (!res.ok || !data.token || !data.url) {
          throw new Error(data.error || "Could not join video room.");
        }
        if (!active) return;

        await room.connect(data.url, data.token);
        if (!active) {
          await room.disconnect();
          return;
        }
        setStatus("connected");

        // Enable camera & mic cleanly (softly continue if user denies one)
        try {
          await room.localParticipant.enableCameraAndMicrophone();
          const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
          if (pub?.track && localVideoRef.current) {
            pub.track.attach(localVideoRef.current);
          }
        } catch {
          setCamOn(false);
          setErrorMsg("Camera/mic permission blocked — you can still chat by text.");
        }

        // Attach already-published remote tracks if stranger joined first
        room.remoteParticipants.forEach((participant: RemoteParticipant) => {
          setRemoteConnected(true);
          participant.trackPublications.forEach((pub) => {
            if (pub.track && pub.isSubscribed) attachRemoteTrack(pub.track as RemoteTrack);
          });
        });
      } catch (err) {
        if (!active) return;
        setStatus("error");
        setErrorMsg(err instanceof Error ? err.message : "Live video unavailable.");
      }
    }

    void connect();

    return () => {
      active = false;
      void room.disconnect();
      roomRef.current = null;
    };
  }, [roomName, identity, displayName]);

  async function toggleMic() {
    const room = roomRef.current;
    if (!room) return;
    const next = !micOn;
    await room.localParticipant.setMicrophoneEnabled(next);
    setMicOn(next);
  }

  async function toggleCam() {
    const room = roomRef.current;
    if (!room) return;
    const next = !camOn;
    await room.localParticipant.setCameraEnabled(next);
    setCamOn(next);
    if (next) {
      const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      if (pub?.track && localVideoRef.current) pub.track.attach(localVideoRef.current);
    }
  }

  const effectiveBlur = unveiled ? 0 : blurPx;

  return (
    <div className="lk-stage">
      {/* Remote Stranger Video */}
      <div className={`lk-tile lk-remote ${remoteSpeaking ? "is-speaking" : ""}`}>
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="lk-video"
          style={{ filter: `blur(${effectiveBlur}px)` }}
        />
        <audio ref={remoteAudioRef} autoPlay />
        {!remoteConnected ? (
          <div className="lk-waiting">
            <span>{status === "error" ? "Video unavailable" : status === "connecting" ? "Connecting…" : `Waiting for ${partnerAlias}’s camera…`}</span>
          </div>
        ) : null}
        <div className="lk-tile-bar">
          <span className="lk-label">{partnerAlias} · {unveiled ? "Veil lifted" : `Blur ${effectiveBlur}px`}</span>
        </div>
      </div>

      {/* Local User Video */}
      <div className="lk-tile lk-local">
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          className="lk-video lk-mirror"
          style={{ filter: `blur(${camOn ? Math.max(0, effectiveBlur - 2) : 14}px)` }}
        />
        <div className="lk-tile-bar">
          <span className="lk-label">You</span>
          <div className="lk-controls">
            <button
              type="button"
              className={`lk-pill ${micOn ? "is-on" : "is-off"}`}
              aria-pressed={micOn}
              aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
              onClick={() => void toggleMic()}
            >
              {micOn ? (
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
              <span>{micOn ? "Mic" : "Muted"}</span>
            </button>
            <button
              type="button"
              className={`lk-pill ${camOn ? "is-on" : "is-off"}`}
              aria-pressed={camOn}
              aria-label={camOn ? "Turn camera off" : "Turn camera on"}
              onClick={() => void toggleCam()}
            >
              {camOn ? (
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                  <rect x="3" y="6" width="13" height="12" rx="2.5" />
                  <path d="m16 10 5-3v10l-5-3v-4Z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                  <path d="m3 3 18 18M10.6 6H14a2 2 0 0 1 2 2v2.4M16 16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 1.1-1.78M16 10l5-3v10l-3.4-2.04" />
                </svg>
              )}
              <span>{camOn ? "Cam" : "Cam off"}</span>
            </button>
          </div>
        </div>
      </div>

      {errorMsg ? <p className="lk-error">{errorMsg}</p> : null}
    </div>
  );
}
