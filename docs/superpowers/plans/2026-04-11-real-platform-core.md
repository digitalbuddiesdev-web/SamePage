# Real Platform Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Same Page run as a real Supabase-backed platform (real auth, real 1:1 blind-date rooms/matches, admin-managed themed/group rooms) while keeping `/instant` no-login and separate.

**Architecture:** Supabase Auth is the only account session. Next.js App Router stays mostly client-rendered but route-guards protected areas via `middleware.ts` + server/client session checks. Sensitive state transitions move behind additive Supabase RPCs/migrations (themes, queue by theme, group rooms/messages, admin ops). `StoreProvider` becomes a DB-hydrating session store for real flows; localStorage is only UI prefs/draft, never auth/match truth.

**Tech Stack:** Next.js 15, React 19, TypeScript strict, Supabase (`@supabase/ssr`, supabase-js), Zod, existing CSS/component system, Supabase CLI, Vercel CLI.

**Spec:** `docs/superpowers/specs/2026-04-11-real-platform-core-design.md`

## Global Constraints

- No homepage layout/UI redesign/polish (`src/app/page.tsx`, hero/feature-showcase visuals stay unchanged except unavoidable shared-type fixes).
- `/instant` remains no-login, ephemeral, anonymous, and separate from account-based rooms.
- Supabase Auth magic-link/OTP is the only real account sign-in; no localStorage fake auth/profile session.
- No live Supabase migration/deploy/Vercel prod mutation without explicit user confirmation; inspect with CLIs first.
- Sensitive transitions use Supabase RLS + SECURITY DEFINER RPCs; do not expose service-role key to client.
- Group rooms are signed-in, moderated, with messages saved.
- 1:1 theme `user_limit` = max users admitted to that theme (queued + active/reveal participants) (spec decision).
- Discover must not fabricate real matches.

## Review Focus

- Signed-out/half-signed-in state: protected routes and store actions fail clearly (no silent no-op that looks logged in).
- Real 1:1 room: two real users join same theme -> same room id -> both see messages -> both vote -> mutual match row/thread resolves to real partner profile.
- Room status drift: active room past `ends_at` becomes reveal/closed and client observes it (no stuck waiting/room).
- Report path: one moderation path; duplicate report returns conflict; room closes and UI reconciles.
- Group room limit/join race: over-limit join rejected atomically; non-member cannot read/send messages.

---

### Task 1: Supabase auth (magic link) + branded email template

**Files:**
- Modify: `src/components/auth-screen.tsx`
- Modify: `src/components/auth-status.tsx`
- Modify: `src/app/auth/callback/route.ts` (only if needed)
- Create: `supabase/email-templates/magic-link.html`
- Create: `supabase/email-templates/README.md`

- [ ] **Step 1: Implement magic-link sign-in UI**
`auth-screen.tsx`: remove localStorage direct auth/profile fabrication. Use `createSupabaseClient().auth.signInWithOtp({ email, options: { emailRedirectTo: <origin>/auth/callback?next=... } })`. States: idle/sending/sent/error. Show clean “Check your email” confirmation with resend. If already signed in via Supabase session, show signed-in card + sign out (`supabase.auth.signOut()`).
- [ ] **Step 2: Make auth status session-based**
`auth-status.tsx`: read session via `supabase.auth.getSession()` + `onAuthStateChange`; show email/sign out; no `same_page_direct_user`.
- [ ] **Step 3: Add branded email template**
Create clean attractive Same Page HTML magic-link template using `{{ .ConfirmationURL }}` / `{{ .Email }}`. README notes: apply in Supabase Auth templates now; non-auth transactional email will move to separate email service later.
- [ ] **Step 4: Manual smoke**
Run `npx tsc --noEmit`. (No live send without confirmation.)

### Task 2: Route protection and admin guard

**Files:**
- Modify: `src/middleware.ts`

- [ ] **Step 1: Guard signed-in app routes**
Protect `/waiting,/room,/reveal,/matches,/discover,/wavelength,/onboarding,/you` (and `/admin`) by requiring Supabase user; redirect to `/auth?next=...`.
- [ ] **Step 2: Admin gate**
For `/admin`, require profile `is_admin=true` (query profiles by user id using server supabase client). Non-admin signed-in users redirect `/`.
- [ ] **Step 3: Keep public routes public**
Ensure `/`, `/instant`, `/auth`, `/safety`, `/terms`, `/privacy`, `/api/clock`, `/api/room/reply` remain accessible as intended.
- [ ] **Step 4: Typecheck**

### Task 3: Store becomes real session/profile store

**Files:**
- Modify: `src/lib/store.tsx`
- Modify: `src/lib/types.ts` (only if needed)

- [ ] **Step 1: Add auth session/profile hydration**
On mount: get Supabase session, load `profiles` row for user, map to `Profile`; subscribe `onAuthStateChange` to refresh/clear. Remove `same_page_direct_user` coupling.
- [ ] **Step 2: Real saveProfile/deleteAccount**
`saveProfile` upserts to `profiles` (auth uid required). `deleteMyAccount` calls RPC then signOut + local clear.
- [ ] **Step 3: Error surfacing**
Store actions return/track errors (minimal) instead of silent void failures where practical.
- [ ] **Step 4: Typecheck**

### Task 4: DB migration — themes, themed 1:1 queue, group rooms

**Files:**
- Create: `supabase/migrations/<timestamp>_themes_group_rooms.sql`

- [ ] **Step 1: Add room_themes**
Table + RLS (public read active, admin CRUD via RPC/is_admin checks). Seed default blind-date theme(s).
- [ ] **Step 2: Theme-aware 1:1 queue/rooms**
Add `theme_id` to `queue_entries`/`rooms` (nullable/backfilled default). New `join_queue(p_theme_id uuid)` enforces active theme + user_limit (queued + active/reveal participants in theme) + existing matching rules. Keep compatibility wrapper for old signature if safe.
- [ ] **Step 3: Group room schema + RPCs**
`group_rooms`, `group_room_members`, `group_room_messages`, reports support as needed. RPCs: `create_group_room` admin, `list/join/leave/send_group_message/close_group_room`; enforce signed-in membership, user_limit atomically, contact-detail guard, moderation/admin.
- [ ] **Step 4: Admin RPCs**
`admin_list_themes/create/update_theme/create_group_room/set_group_room_active` (is_admin guarded). Extend overview/counts.
- [ ] **Step 5: SQL review**
Run `Get-Content` self-review for RLS/grants/auth checks; do NOT apply live without confirmation.

### Task 5: Real 1:1 room/match/thread wiring

**Files:**
- Modify: `src/lib/store.tsx`
- Modify: `src/components/waiting-screen.tsx`
- Modify: `src/components/room-screen.tsx`
- Modify: `src/components/reveal-screen.tsx`
- Modify: `src/components/matches-screen.tsx`
- Modify: `src/components/thread-screen.tsx`
- Modify: `src/components/report-dialog.tsx`

- [ ] **Step 1: Waiting/room use real room IDs/status**
Join queue by selected theme; poll/load room; observe status transitions; no sample persona as real partner.
- [ ] **Step 2: Real vote/match resolution**
Store vote result from RPC; on match load real match+partner (`get_match_partner`/query). Remove fabricated match ids.
- [ ] **Step 3: Real thread/report/block**
Thread screen loads DB messages/match; send/block/report use real IDs. Report dialog reconciles state after API success.
- [ ] **Step 4: Typecheck**

### Task 6: Admin panel + group room UI

**Files:**
- Modify: `src/components/admin-screen.tsx`
- Create: `src/app/groups/page.tsx` (or `/rooms`) + component
- Create: `src/components/group-rooms-screen.tsx`
- Create: `src/components/group-room-screen.tsx`
- Modify: `src/components/shell.tsx` nav links (minimal, no homepage redesign)

- [ ] **Step 1: Admin management UI**
Manage themes (create/edit/activate/limit), manage group rooms, resolve reports, view counts.
- [ ] **Step 2: Signed-in group room UI**
List active group rooms by theme; join/leave/chat; show limit/member count; moderated/report.
- [ ] **Step 3: Keep instant separate**
No auth requirement for `/instant`; no nav confusion.
- [ ] **Step 4: Typecheck/build**

### Task 7: Verification and safe rollout

**Files:**
- No code changes expected

- [ ] **Step 1: `npx tsc --noEmit`**
- [ ] **Step 2: `npm run build` (or targeted build)**
- [ ] **Step 3: Supabase/Vercel inspection**
Use CLIs read-only; report migration apply/deploy commands for explicit confirmation.
- [ ] **Step 4: Manual smoke checklist**
Auth magic link, protected routes, 1:1 room, report, match thread, admin theme/group room, `/instant` logged out.
