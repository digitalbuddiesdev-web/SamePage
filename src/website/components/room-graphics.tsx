"use client";

import type { RoomSlug } from "@/lib/rooms";

type IconProps = {
  size?: number;
  className?: string;
};

export function BlindDateVeilIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg
      className={`room-glyph room-glyph-veil ${className}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rg-veil-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff7fc4" />
          <stop offset="1" stopColor="#727fff" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(255,127,196,0.08)" stroke="url(#rg-veil-grad)" strokeOpacity="0.45" />
      <circle className="rg-float-left" cx="24" cy="32" r="9.5" fill="rgba(255,127,196,0.22)" stroke="#ff7fc4" strokeWidth="1.6" />
      <circle className="rg-float-right" cx="40" cy="32" r="9.5" fill="rgba(114,127,255,0.22)" stroke="#727fff" strokeWidth="1.6" />
      <line className="rg-veil-line" x1="32" y1="15" x2="32" y2="49" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.4" strokeDasharray="3 3" />
      <circle className="rg-pulse" cx="32" cy="32" r="3" fill="#ffffff" />
    </svg>
  );
}

export function MusicVinylIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg
      className={`room-glyph room-glyph-vinyl ${className}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rg-vinyl-grad" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#727fff" />
          <stop offset="1" stopColor="#ff7fc4" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(114,127,255,0.09)" stroke="url(#rg-vinyl-grad)" strokeOpacity="0.45" />
      <g className="rg-spin">
        <circle cx="32" cy="32" r="17" stroke="url(#rg-vinyl-grad)" strokeWidth="1.8" />
        <circle cx="32" cy="32" r="12" stroke="rgba(255,255,255,0.25)" strokeWidth="1" strokeDasharray="6 4" />
        <circle cx="32" cy="32" r="7" fill="rgba(114,127,255,0.28)" stroke="#9d8cff" strokeWidth="1.4" />
      </g>
      <circle className="rg-pulse" cx="32" cy="32" r="2.2" fill="#ffffff" />
      <rect className="rg-eq rg-eq-1" x="15" y="42" width="2.6" height="8" rx="1.3" fill="#ff7fc4" />
      <rect className="rg-eq rg-eq-2" x="46.4" y="40" width="2.6" height="10" rx="1.3" fill="#727fff" />
    </svg>
  );
}

export function RainChaiIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg
      className={`room-glyph room-glyph-chai ${className}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rg-chai-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f5b864" />
          <stop offset="1" stopColor="#c98562" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(245,184,100,0.08)" stroke="url(#rg-chai-grad)" strokeOpacity="0.48" />
      <path d="M21 31h18v7a9 9 0 0 1-9 9h0a9 9 0 0 1-9-9v-7Z" fill="rgba(245,184,100,0.2)" stroke="#f5b864" strokeWidth="1.6" />
      <path d="M39 33h3a4 4 0 0 1 0 8h-3" stroke="#f5b864" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="18" y1="49" x2="42" y2="49" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
      <path className="rg-steam rg-steam-1" d="M26 26c0-2.5 2-2.5 2-5" stroke="#f5b864" strokeWidth="1.5" strokeLinecap="round" />
      <path className="rg-steam rg-steam-2" d="M32 25c0-2.5 2-2.5 2-5" stroke="#ffe2b3" strokeWidth="1.5" strokeLinecap="round" />
      <line className="rg-rain rg-rain-1" x1="15" y1="15" x2="13" y2="21" stroke="#8ec7ff" strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
      <line className="rg-rain rg-rain-2" x1="48" y1="14" x2="46" y2="20" stroke="#8ec7ff" strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function CreativePrismIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg
      className={`room-glyph room-glyph-prism ${className}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rg-prism-grad" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7be6d8" />
          <stop offset="1" stopColor="#727fff" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(123,230,216,0.08)" stroke="url(#rg-prism-grad)" strokeOpacity="0.48" />
      <g className="rg-prism-float">
        <polygon points="32,14 48,43 16,43" fill="rgba(123,230,216,0.16)" stroke="url(#rg-prism-grad)" strokeWidth="1.7" strokeLinejoin="round" />
        <line x1="32" y1="14" x2="32" y2="43" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" />
        <line x1="22" y1="33" x2="42" y2="33" stroke="#ff7fc4" strokeOpacity="0.7" strokeWidth="1.2" />
      </g>
      <circle className="rg-orbit-dot" cx="46" cy="21" r="2.6" fill="#7be6d8" />
    </svg>
  );
}

export function StargazerIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg className={`room-glyph ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(111,168,255,0.09)" stroke="#6fa8ff" strokeOpacity="0.45" />
      <circle className="rg-orbit-slow" cx="32" cy="32" r="16" stroke="#a78bfa" strokeOpacity="0.4" strokeDasharray="4 6" strokeWidth="1.3" />
      <path className="rg-pulse" d="M32 17l2.6 8.2L43 28l-8.4 2.8L32 39l-2.6-8.2L21 28l8.4-2.8L32 17Z" fill="rgba(111,168,255,0.32)" stroke="#6fa8ff" strokeWidth="1.4" strokeLinejoin="round" />
      <circle className="rg-pulse" cx="46" cy="19" r="2" fill="#a78bfa" />
    </svg>
  );
}

export function HonestQuestionsIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg className={`room-glyph ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(255,138,122,0.09)" stroke="#ff8a7a" strokeOpacity="0.48" />
      <path className="rg-float-left" d="M18 24a8 8 0 0 1 8-8h12a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8h-6l-6 6v-6h0a8 8 0 0 1-8-8v-8Z" fill="rgba(255,138,122,0.18)" stroke="#ff8a7a" strokeWidth="1.6" strokeLinejoin="round" />
      <circle className="rg-pulse" cx="27" cy="28" r="2" fill="#ffffff" />
      <circle className="rg-pulse" cx="37" cy="28" r="2" fill="#ff7fc4" />
    </svg>
  );
}

export function FilmClubIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg className={`room-glyph ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(244,162,97,0.09)" stroke="#f4a261" strokeOpacity="0.48" />
      <g className="rg-spin">
        <circle cx="32" cy="32" r="15" stroke="#f4a261" strokeWidth="1.6" />
        <circle cx="32" cy="22" r="2.6" fill="#e07a9a" />
        <circle cx="32" cy="42" r="2.6" fill="#f4a261" />
        <circle cx="22" cy="32" r="2.6" fill="#f4a261" />
        <circle cx="42" cy="32" r="2.6" fill="#e07a9a" />
      </g>
      <circle className="rg-pulse" cx="32" cy="32" r="2.2" fill="#ffffff" />
    </svg>
  );
}

export function NightOwlsIcon({ size = 44, className = "" }: IconProps) {
  return (
    <svg className={`room-glyph ${className}`} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="52" height="52" rx="16" fill="rgba(94,234,212,0.08)" stroke="#5eead4" strokeOpacity="0.45" />
      <path className="rg-prism-float" d="M36 18a14 14 0 1 0 10 23 11 11 0 1 1-10-23Z" fill="rgba(94,234,212,0.22)" stroke="#5eead4" strokeWidth="1.6" strokeLinejoin="round" />
      <circle className="rg-pulse" cx="44" cy="21" r="2.2" fill="#6366f1" />
      <circle className="rg-pulse" cx="48" cy="28" r="1.5" fill="#ffffff" />
    </svg>
  );
}

export function RoomIcon({ slug, size = 44, className = "" }: { slug: RoomSlug; size?: number; className?: string }) {
  if (slug === "velvet-blind-date") return <BlindDateVeilIcon size={size} className={className} />;
  if (slug === "stargazer-lounge") return <StargazerIcon size={size} className={className} />;
  if (slug === "honest-questions") return <HonestQuestionsIcon size={size} className={className} />;
  if (slug === "midnight-music") return <MusicVinylIcon size={size} className={className} />;
  if (slug === "rainy-chai-club") return <RainChaiIcon size={size} className={className} />;
  if (slug === "night-film-club") return <FilmClubIcon size={size} className={className} />;
  if (slug === "city-night-owls") return <NightOwlsIcon size={size} className={className} />;
  return <CreativePrismIcon size={size} className={className} />;
}

export function RoomAmbientGraphic({ accent, accentSoft }: { accent: string; accentSoft: string }) {
  return (
    <svg className="room-ambient-svg" viewBox="0 0 220 220" fill="none" aria-hidden="true">
      <circle className="rg-orbit-slow" cx="110" cy="110" r="88" stroke={accent} strokeOpacity="0.28" strokeDasharray="6 10" strokeWidth="1.2" />
      <circle className="rg-orbit-rev" cx="110" cy="110" r="62" stroke={accentSoft} strokeOpacity="0.34" strokeDasharray="4 8" strokeWidth="1.4" />
      <circle cx="110" cy="110" r="34" fill={accent} fillOpacity="0.08" stroke={accent} strokeOpacity="0.4" strokeWidth="1" />
      <circle className="rg-pulse" cx="110" cy="22" r="4" fill={accent} />
      <circle className="rg-pulse" cx="172" cy="110" r="3.5" fill={accentSoft} />
    </svg>
  );
}
