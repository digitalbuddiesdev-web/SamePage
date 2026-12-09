# Same Page

**Seven minutes. Two strangers.**  
Anonymous text or veiled video every night at **9:00 PM IST**. Names and profiles unlock only when both people independently say yes.

---

## Core Experience

- **9:00 PM IST Nightly Room (`/`, `/waiting`, `/room`):**
  - Live countdown and preview simulator (`Simulate 9 PM`).
  - Interactive pre-room demo (`LiveRoomBooth`) with `0px–28px` veil blur control, preset veil toggles, live contact-detail guardrail checks, and chemistry warmth meter.
  - Real-time 7-minute rooms powered by Supabase Realtime (`room_messages`) and peer-to-peer WebRTC veiled video signaling (`webrtc:<roomId>`).
- **Wavelength Game (`/wavelength`):**
  - 8-step interactive compatibility deck (Personality Deck, Scenario Room, and Daily Question) with Framer Motion transitions, custom user answers on every prompt, and AI opener preview (`/api/room/reply`).
- **Private Mutual Reveal (`/reveal` & `/matches`):**
  - Independent server-side voting (`cast_vote` RPC) with zero unreturned-yes exposure.
  - Mutual matches unlock full profiles, shared wavelength signals, and persistent match threads (`/matches/[id]`).
- **4-Step Profile Creation (`/onboarding`, `/you`, `/auth`):**
  - Guided 4-step wizard (Essentials, Who you seek, City & interests, Bio & mutual reveal preview) plus Supabase magic-link authentication (`/auth/callback`) and press-and-hold `HoldToConfirmButton` safety actions.
- **Safety & Moderation (`/safety`, `/admin`, `/api/moderation`):**
  - In-room contact guardrail, double-tap skip, 1-tap report, city-level location only, and admin moderation overview.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling & Motion:** Custom CSS design system + Tailwind CSS v4 + Framer Motion + WebGL2 `CorollaGleam`
- **Backend & Auth:** Supabase (PostgreSQL, Row Level Security, RPCs, Realtime Broadcast & Postgres Changes, Magic-Link Auth)
- **Validation:** Zod

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:

```bash
cp .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

### 3. Apply database schema

Run the SQL migration in `supabase/migrations/20261208081500_same_page_schema.sql` against your Supabase project (via Supabase CLI `supabase db push` or the SQL Editor).

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |

---

## Project Structure

```text
src/
├── app/
│   ├── api/              # /api/clock, /api/moderation, /api/room/reply
│   ├── auth/             # Magic-link sign-in & /auth/callback PKCE handler
│   ├── onboarding/       # 4-step profile creation flow
│   ├── waiting/          # 9:00 PM pairing queue
│   ├── room/             # Live 7-minute anonymous text & veiled video room
│   ├── reveal/           # Private mutual reveal vote
│   ├── matches/          # Unlocked mutual matches & threads
│   ├── wavelength/       # 8-step interactive Wavelength game
│   ├── safety/           # Privacy commitments & guardrail tester
│   ├── you/              # Profile editor & HoldToConfirmButton data reset
│   └── admin/            # Moderation dashboard
├── components/           # UI screens, Framer Motion controls & 3D art cards
└── lib/                  # Supabase clients, store, types, clock & sample data
supabase/
└── migrations/           # Schema, RLS policies, Realtime & RPC functions
```
