"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export function MotionArtCard({
  src,
  alt,
  badge,
  caption,
  aspect = "square",
  priority = false,
  floatMode = "drift",
  poster,
}: {
  src: string;
  alt: string;
  badge?: string;
  caption?: string;
  aspect?: "square" | "portrait" | "wide";
  priority?: boolean;
  floatMode?: "drift" | "breathe" | "none";
  poster?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [inView, setInView] = useState(false);
  const isVideo = /\.(mp4|webm)(\?|$)/i.test(src);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold: 0.14, rootMargin: "120px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (inView) {
      void v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [inView, visible]);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
    const rx = (0.5 - py) * 9;
    const ry = (px - 0.5) * 11;
    el.style.setProperty("--art-rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--art-ry", `${ry.toFixed(2)}deg`);
    el.style.setProperty("--art-gx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--art-gy", `${(py * 100).toFixed(1)}%`);
  }

  function handlePointerLeave() {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty("--art-rx", "0deg");
    el.style.setProperty("--art-ry", "0deg");
    el.style.setProperty("--art-gx", "50%");
    el.style.setProperty("--art-gy", "50%");
  }

  return (
    <div
      ref={cardRef}
      className={`motion-art-card is-${aspect} ${visible ? "is-visible" : ""}`}
      data-float={floatMode}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="motion-art-inner">
        {isVideo ? (
          <video
            ref={videoRef}
            className="motion-art-img motion-art-video"
            muted
            loop
            playsInline
            autoPlay
            preload="metadata"
            poster={poster}
            aria-label={alt}
          >
            {visible ? <source src={src} type="video/mp4" /> : null}
          </video>
        ) : (
          <Image
            src={src}
            alt={alt}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 460px"
            className="motion-art-img"
          />
        )}
        <div className="motion-art-glare" aria-hidden="true" />
        <div className="motion-art-veil-sheen" aria-hidden="true" />
        {badge ? <span className="motion-art-badge">{badge}</span> : null}
        {caption ? <p className="motion-art-caption">{caption}</p> : null}
      </div>
    </div>
  );
}

export function RitualOrbitGraphic({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 240"
      className={`custom-graphic ritual-orbit-svg ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ritualGradA" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#727fff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ff7fc4" stopOpacity="0.85" />
        </linearGradient>
        <radialGradient id="ritualGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#727fff" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#ff7fc4" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#07080f" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="120" cy="120" r="105" fill="url(#ritualGlow)" />

      <g className="orbit-ring-cw">
        <circle
          cx="120"
          cy="120"
          r="88"
          fill="none"
          stroke="url(#ritualGradA)"
          strokeWidth="1.5"
          strokeDasharray="14 10 4 10"
          opacity="0.7"
        />
        <circle cx="120" cy="32" r="5" fill="#727fff" />
        <circle cx="208" cy="120" r="4" fill="#ff7fc4" />
      </g>

      <g className="orbit-ring-ccw">
        <circle
          cx="120"
          cy="120"
          r="64"
          fill="none"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1.25"
          strokeDasharray="6 8"
        />
        <circle cx="75" cy="75" r="4.5" fill="#ffb357" />
      </g>

      {/* Interlocking frosted arches */}
      <path
        d="M84 148 V112 A36 36 0 0 1 156 112 V148"
        fill="none"
        stroke="url(#ritualGradA)"
        strokeWidth="5"
        strokeLinecap="round"
        className="arch-pulse-a"
      />
      <path
        d="M100 148 V116 A20 20 0 0 1 140 116 V148"
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="3"
        strokeLinecap="round"
        className="arch-pulse-b"
      />
      <circle cx="120" cy="116" r="8" fill="#ff7fc4" className="core-beacon" />
    </svg>
  );
}

export function VeilCurtainGraphic({ outcome }: { outcome: "mutual" | "quiet" }) {
  return (
    <svg
      viewBox="0 0 320 120"
      className="custom-graphic veil-curtain-svg"
      data-outcome={outcome}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="veilBridgeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#727fff" />
          <stop offset="50%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ff7fc4" />
        </linearGradient>
      </defs>

      {/* Left silhouette node */}
      <g className="veil-node-left">
        <circle cx="74" cy="46" r="14" fill="rgba(114, 127, 255, 0.28)" stroke="#727fff" strokeWidth="2" />
        <path
          d="M48 92 C48 74 100 74 100 92"
          fill="rgba(114, 127, 255, 0.2)"
          stroke="#727fff"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Right silhouette node */}
      <g className="veil-node-right">
        <circle cx="246" cy="46" r="14" fill="rgba(255, 127, 196, 0.28)" stroke="#ff7fc4" strokeWidth="2" />
        <path
          d="M220 92 C220 74 272 74 272 92"
          fill="rgba(255, 127, 196, 0.2)"
          stroke="#ff7fc4"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Connection beam */}
      <line
        x1="102"
        y1="56"
        x2="218"
        y2="56"
        stroke="url(#veilBridgeGrad)"
        strokeWidth="2.5"
        strokeDasharray="6 6"
        className="veil-beam"
      />

      {/* Frosted glass curtain plane */}
      <rect
        x="152"
        y="16"
        width="16"
        height="88"
        rx="8"
        fill="rgba(255,255,255,0.14)"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.5"
        className="veil-glass-pane"
      />
    </svg>
  );
}

export function SafetyPrismGraphic({ size = 48 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="custom-graphic safety-prism-svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#727fff" />
          <stop offset="100%" stopColor="#ff7fc4" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(114,127,255,0.28)" strokeWidth="1.5" strokeDasharray="4 5" className="orbit-ring-cw" />
      <path
        d="M32 10 L50 18 V32 C50 43.5 42.2 51.4 32 55 C21.8 51.4 14 43.5 14 32 V18 L32 10 Z"
        fill="rgba(114, 127, 255, 0.14)"
        stroke="url(#shieldGrad)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M25 32.5 L30 37.5 L40 26.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shield-check"
      />
    </svg>
  );
}
