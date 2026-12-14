# Same Page — Real Platform Core Design (2026-04-11)

## Intent / why
Make Same Page work as a real platform (not a local preview mixed with partial DB calls) on the existing Supabase + Vercel deployment. Users must be able to sign in with real sessions, join real rooms, get real mutual matches/threads, and admins must manage themed rooms safely. Internal/platform fixes come before homepage UI polish (no homepage layout/UI redesign in this pass).

## Goals
- Real Supabase-authenticated sessions (email magic link / OTP). No fake/local “signed in” state.
- Server-authoritative room/queue/reveal/match/thread flows for signed-in blind-date 1:1 rooms.
- Keep `/instant` as **no-login, ephemeral, anonymous** 1:1 chat, separate from account-based rooms.
- Add signed-in, moderated, DB-saved **group rooms** with admin-set user limits.
- Add admin-managed **room themes** (multiple) for both 1:1 blind-date and group rooms.
- Clean, attractive Same Page magic-link email template; structure allows adding a separate email service later for non-auth mail.
- Use connected Supabase/Vercel CLIs for inspection/deploy support; **no live migration/deploy without explicit confirmation**.

## Non-goals / anti-goals
- No homepage UI redesign/polish (only minimal functional wiring where required).
- No full production email-service integration now (Resend/Postmark/etc.) beyond auth-template readiness.
- No fake Discover auto-matches. Discover real swipe-matching backend is deferred unless explicitly added.
- No TURN/media-server rollout (note limitation only).
- Anti-goal: any flow that appears signed-in/matched but is only localStorage/sample data.

## Constraints
- Existing live Supabase project + Vercel hosting; migrations already exist and some were applied live.
- RLS + SECURITY DEFINER RPC pattern is the security boundary; client must not directly own sensitive transitions.
- `/instant` must remain usable without login.
- Current room UI is 1:1 (text/veiled video). Group room is chat-first (text), moderated, saved.
- Keep changes small/compatible with existing routes where possible.

## Approaches considered

### A) Real-platform core, single auth system (picked)
- Supabase Auth magic link is the only account session. Store hydrates from Supabase session/profile/DB rows.
- Real 1:1 blind-date uses DB rooms/votes/matches with real participant IDs.
- Group rooms are a new DB-backed subsystem (separate tables/RPCs) with membership limits.
- Pros: trustworthy state, matches existing schema direction, smallest path to “actually works”. Cons: larger refactor of store/screens.

### B) Dual real + preview mode (rejected)
- Keep local preview mode behind explicit flag. Pros: demos. Cons: more branches/bugs; repeats the current split-state problem.

### C) No-login group rooms (rejected by user)
- Simpler but unmoderated/unsaved identity model conflicts with “signed-in, moderated, messages saved”.

## Design

### 1. Auth / session
- `/auth` uses Supabase `signInWithOtp` (magic link; email OTP-ready). Show clear success/error states.
- `src/app/auth/callback/route.ts` remains code-exchange; default next is `/onboarding` or `/you` based on profile presence.
- New client auth helper/hooks: `supabase.auth.getSession()` + `onAuthStateChange`; `AuthStatus` reads Supabase user.
- `StoreProvider` loads profile from `profiles` by auth user id; no local fake profile. LocalStorage used only for non-auth UI prefs (e.g. sound) and optional draft; not source of truth for auth/rooms/matches.
- `middleware.ts` protects admin (`/admin` requires signed-in + admin check via DB-safe route guard) and signed-in app routes (`/waiting,/room,/reveal,/matches,/matches/*,/discover,/wavelength,/onboarding,/you`). Public: `/`, `/instant`, `/auth`, `/safety`, `/terms`, `/privacy`, static assets/API clock.
- Admin check: server-side via profile `is_admin` (RPC/query in server context); UI hides admin links unless admin.

### 2. Magic-link email template
- Add `supabase/email-templates/magic-link.html` (+ plain-text fallback notes in docs/comments) styled with Same Page branding: dark background, warm cream text, clear “Sign in to Same Page” button, short privacy copy, fallback URL.
- Template variables use Supabase Go template fields (`{{ .ConfirmationURL }}`, `{{ .Email }}`, etc.).
- Add `docs/superpowers/specs/` companion note for applying template in Supabase dashboard/CLI config now; keep non-auth emails out of Supabase Auth so a future email service can own them.

### 3. Data model / migrations (additive, idempotent)
- **`room_themes`**: `id uuid pk`, `slug text unique`, `name text`, `description text`, `kind text check ('blind_date_1to1','group')`, `user_limit int > 0`, `is_active bool`, `starts_at timestamptz null`, `ends_at timestamptz null`, `created_by uuid`, timestamps. RLS: public read active themes; admin manage.
- **Blind-date 1:1**: extend `rooms` with `theme_id uuid null references room_themes` (backfill default theme). `queue_entries` gets `theme_id` (or queue keyed by theme). `join_queue(p_theme_id uuid)` enforces: signed-in, profile exists, theme active, not over limit, existing active/reveal room reuse, compatibility pairing inside same theme. `user_limit` for 1:1 theme = max users currently admitted in that theme (queued + active/reveal participants) (my call; prevents overload, simple).
- **Group rooms**: `group_rooms` (`id, theme_id, name, slug, user_limit, is_active, created_by, created_at`), `group_room_members` (`room_id,user_id,joined_at,status` unique), `group_room_messages` (`id,room_id,sender_id,body,created_at`). RLS: members can read room/messages they belong to; admins can read/moderate. RPCs: `join_group_room`, `leave_group_room`, `send_group_room_message` (contact-detail guard + length + membership), `close_group_room`/admin moderation, `report_group_message`/room report path.
- **Profiles/admin**: keep `is_admin` server-owned. Add admin RPCs for theme/group room CRUD/listing and moderation overview (reports + rooms + counts).
- **Swipes/discover**: keep table but fence UI action so it cannot fabricate matches; no direct permissive client behavior beyond intended RPC (follow-up migration if needed).

### 4. Client store / flows
- Replace monolithic local-only night state with DB-backed state for real flows:
  - `joinQueue(themeId)` calls RPC, stores waiting state with theme; polls/re-fetches room by id.
  - `beginRoom()` loads room by id and resolves actual partner profile via RPC (`get_match_partner` for matched reveal/thread contexts; for active room show anonymous partner presence only).
  - Room status sync: poll room row (and/or realtime subscription to room updates) so active->reveal/closed/matched is observed.
  - Messages: realtime subscription by room id; send via RPC only.
  - Vote: call RPC, store pending/result from server; on matched fetch match record/partner.
  - Matches/threads: load from DB (`matches` + `get_match_partner`/messages RPC/query allowed by RLS), real `matchId`.
  - Report: one path through `/api/moderation`/RPC then local state refresh; no duplicate local-only report record for real room.
- `skipStranger()` for real room: leave queue / end or skip safely without orphaning active room state (server RPC preferred).
- `Discover`: disable “match fabrication”; show “coming soon / preview unavailable” or read-only UI without creating fake matches.

### 5. Admin panel
- Real admin page (signed-in admin only): overview metrics, report queue resolve, theme CRUD (name/kind/limit/active/schedule), group room CRUD/close, and list active rooms/queue counts.
- Uses RPCs/service-role-safe server actions or authenticated RPCs guarded by `is_admin()`.

### 6. Vercel/Supabase ops
- Use `supabase` CLI to inspect/link/status and generate/apply migration only after confirmation; use `vercel` CLI to inspect env/deploy status.
- Env: existing `NEXT_PUBLIC_SUPABASE_URL/PUBLISHABLE_KEY`; no service-role key in client. Any admin server action uses server-side Supabase with user session.

## Risks / checks
- Migration ordering on live DB: inspect remote migration history before applying.
- Existing users with local-only data: local state will no longer be authoritative; handle gracefully (prompt sign-in/profile).
- Magic-link deliverability depends on Supabase Auth email settings/domain; template improves content, not domain reputation.
- Group-room moderation/reporting must not expose private data via RLS.
- Realtime scale is modest; polling fallback for room status is acceptable.

## Verification (before claiming done)
- Typecheck/build.
- Supabase migration lint/review; apply only with confirmation.
- Manual smoke (two real accounts): sign-in email -> profile -> themed 1:1 queue -> room -> messages -> mutual reveal -> match thread; report flow; admin theme/group room create/limit/join; `/instant` still works logged out. 

## Builder decisions (my calls)
- 1:1 theme `user_limit` means max users admitted to that theme (queue + active/reveal participants).
- Group rooms are text-first, signed-in, moderated, saved.
- Discover match fabrication removed/fenced in this pass (real swipe backend deferred).
