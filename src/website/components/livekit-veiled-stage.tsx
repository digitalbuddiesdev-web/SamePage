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
};

export function LiveKitVeiledStage({
  roomName,
  identity,
  displayName,
  partnerAlias,
  blurPx,
  unveiled = false,
}: Props) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const roomRef = useRef<Room | null>(null);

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
            <button type="button" className="lk-pill" aria-pressed={micOn} onClick={() => void toggleMic()}>
              {micOn ? "Mic on" : "Muted"}
            </button>
            <button type="button" className="lk-pill" aria-pressed={camOn} onClick={() => void toggleCam()}>
              {camOn ? "Cam on" : "Cam off"}
            </button>
          </div>
        </div>
      </div>

      {errorMsg ? <p className="lk-error">{errorMsg}</p> : null}
    </div>
  );
}
