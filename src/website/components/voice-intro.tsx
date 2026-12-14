"use client";

import { useEffect, useRef, useState } from "react";

const VOICE_KEY = "same_page_voice_intro";

export function VoiceIntroWidget() {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VOICE_KEY);
      if (saved) setAudioUrl(saved);
    } catch {
      // Ignore read errors
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  async function toggleRecord() {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNote("Voice recording is unavailable in this browser.");
      return;
    }

    setNote(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result);
          setAudioUrl(dataUrl);
          try {
            localStorage.setItem(VOICE_KEY, dataUrl);
          } catch {
            // Ignore quota errors
          }
        };
        reader.readAsDataURL(blob);
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => {
          if (s >= 9) {
            recorder.stop();
            setRecording(false);
            if (timerRef.current) window.clearInterval(timerRef.current);
            return 10;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setNote("Microphone permission declined.");
    }
  }

  function togglePlay() {
    if (!audioUrl) return;
    if (!audioRef.current) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.onended = () => setPlaying(false);
    }
    if (playing) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
    } else {
      audioRef.current.src = audioUrl;
      void audioRef.current.play();
      setPlaying(true);
    }
  }

  function clearVoice() {
    audioRef.current?.pause();
    setPlaying(false);
    setAudioUrl(null);
    try {
      localStorage.removeItem(VOICE_KEY);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="voice-intro-box">
      <div className="voice-intro-head">
        <span className="meta">10-SECOND VOICE INTRO</span>
        <span className="meta">{recording ? `Recording ${seconds}s / 10s` : audioUrl ? "Ready" : "Optional"}</span>
      </div>
      <div className="voice-intro-controls">
        <button
          type="button"
          className={`chip ${recording ? "chip-on" : ""}`}
          onClick={() => void toggleRecord()}
        >
          {recording ? "■ Stop recording" : audioUrl ? "🎙 Re-record" : "🎙 Record 10s intro"}
        </button>
        {audioUrl ? (
          <>
            <button type="button" className="chip" onClick={togglePlay}>
              {playing ? "⏸ Pause" : "▶ Play voice intro"}
            </button>
            <button type="button" className="feature-link" onClick={clearVoice}>
              Remove
            </button>
          </>
        ) : null}
      </div>
      {note ? <p className="quiet">{note}</p> : null}
    </div>
  );
}
