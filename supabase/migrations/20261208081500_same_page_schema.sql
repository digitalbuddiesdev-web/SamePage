-- Same Page: core schema, row-level security, and atomic room RPCs.
-- Sensitive transitions (pairing, voting, reveal, reporting) run only through
-- SECURITY DEFINER functions. Clients never write rooms, votes, or matches directly.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.room_status as enum ('active', 'reveal', 'matched', 'closed');
create type public.vote_choice as enum ('yes', 'no');
create type public.report_status as enum ('open', 'reviewing', 'resolved');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  date_of_birth date not null,
  gender text not null check (gender in ('Woman', 'Man', 'Nonbinary')),
  seeking text[] not null default '{}' check (seeking <@ array['Woman', 'Man', 'Nonbinary']::text[] and cardinality(seeking) > 0),
  age_min int not null check (age_min between 18 and 99),
  age_max int not null check (age_max between 18 and 99),
  intention text not null check (intention in ('Something serious', 'Open to either', 'Friendship first')),
  city text not null check (char_length(city) between 1 and 60),
  interests text[] not null default '{}' check (cardinality(interests) between 2 and 12),
  bio text not null check (char_length(btrim(bio)) between 1 and 400),
  wavelength jsonb not null default '{"deck": {}, "scenarios": {}, "dailyQuestion": ""}'::jsonb,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint age_range check (age_min <= age_max)
);

create table public.queue_entries (
  user_id uuid primary key references auth.users (id) on delete cascade,
  night_date date not null,
  joined_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  night_date date not null default (now() at time zone 'Asia/Kolkata')::date,
  theme_title text not null,
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid references auth.users (id) on delete set null,
  persona_id text,
  persona_agrees boolean not null default true,
  status public.room_status not null default 'active',
  closed_reason text,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '7 minutes',
  created_at timestamptz not null default now(),
  constraint has_partner check (user_b is not null or persona_id is not null)
);

create index rooms_user_a_idx on public.rooms (user_a, started_at desc);
create index rooms_user_b_idx on public.rooms (user_b, started_at desc);

create table public.room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  sender_kind text not null check (sender_kind in ('user', 'persona')),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index room_messages_room_idx on public.room_messages (room_id, created_at);

create table public.room_votes (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  choice public.vote_choice not null,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid unique references public.rooms (id) on delete set null,
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid references auth.users (id) on delete cascade,
  persona_id text,
  theme_title text not null,
  shared_signals text[] not null default '{}',
  blocked_by uuid references auth.users (id) on delete set null,
  blocked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint match_has_partner check (user_b is not null or persona_id is not null)
);

create index matches_user_a_idx on public.matches (user_a);
create index matches_user_b_idx on public.matches (user_b);

create table public.match_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  sender_kind text not null check (sender_kind in ('user', 'persona')),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index match_messages_match_idx on public.match_messages (match_id, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  room_id uuid references public.rooms (id) on delete set null,
  reason text not null check (reason in (
    'Inappropriate messages', 'Asked for contact details', 'Spam', 'They seemed under 18', 'Something else'
  )),
  note text not null default '' check (char_length(note) <= 1000),
  phase text not null default 'room',
  status public.report_status not null default 'open',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.ist_today()
returns date language sql stable set search_path = public as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_room_participant(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.rooms r
    where r.id = p_room and auth.uid() in (r.user_a, r.user_b)
  );
$$;

create or replace function public.is_match_participant(p_match uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    where m.id = p_match and auth.uid() in (m.user_a, m.user_b)
  );
$$;

create or replace function public.has_contact_details(p_body text)
returns boolean language sql immutable as $$
  select p_body ~* '[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+'
      or p_body ~ '(\+?[0-9][[:space:]-]?){10,}'
      or p_body ~* '(https?://|instagram\.com|t\.me/|wa\.me/)';
$$;

-- Profile validation: adults only, normalised arrays, server-owned timestamps.
create or replace function public.profiles_before_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.date_of_birth > (current_date - interval '18 years')::date then
    raise exception 'You need to be 18 or older.' using errcode = '23514';
  end if;
  if new.date_of_birth < (current_date - interval '120 years')::date then
    raise exception 'Check the date of birth.' using errcode = '23514';
  end if;
  new.name := btrim(new.name);
  new.bio := btrim(new.bio);
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.is_admin := false;
  end if;
  return new;
end $$;

create trigger profiles_before_write
before insert or update on public.profiles
for each row execute function public.profiles_before_write();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.queue_entries enable row level security;
alter table public.rooms enable row level security;
alter table public.room_messages enable row level security;
alter table public.room_votes enable row level security;
alter table public.matches enable row level security;
alter table public.match_messages enable row level security;
alter table public.reports enable row level security;

-- Profiles: you see and edit only yourself. Partners are read through
-- get_match_partner(), which exposes reveal-safe fields after a mutual yes.
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "queue: read own" on public.queue_entries
  for select to authenticated using (user_id = auth.uid());

create policy "rooms: participants read" on public.rooms
  for select to authenticated using (auth.uid() in (user_a, user_b) or public.is_admin());

create policy "room messages: participants read" on public.room_messages
  for select to authenticated using (public.is_room_participant(room_id) or public.is_admin());

-- Votes: only your own vote is ever readable. Never the other person's.
create policy "votes: read own" on public.room_votes
  for select to authenticated using (user_id = auth.uid());

create policy "matches: participants read" on public.matches
  for select to authenticated using (auth.uid() in (user_a, user_b) or public.is_admin());

create policy "match messages: participants read" on public.match_messages
  for select to authenticated using (public.is_match_participant(match_id) or public.is_admin());

create policy "reports: read own or admin" on public.reports
  for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy "reports: admin update" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Grants: anon gets nothing; authenticated writes only through RPCs, except
-- profile columns a person owns. is_admin is never client-writable.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke insert, update, delete on all tables in schema public from authenticated;

grant select on all tables in schema public to authenticated;
grant insert (id, email, name, date_of_birth, gender, seeking, age_min, age_max, intention, city, interests, bio, wavelength)
  on public.profiles to authenticated;
grant update (email, name, date_of_birth, gender, seeking, age_min, age_max, intention, city, interests, bio, wavelength)
  on public.profiles to authenticated;
grant update (status) on public.reports to authenticated;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Closes rooms left open past the decision window. Silence reveals nothing.
create or replace function public.close_stale_rooms()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.rooms
     set status = 'closed', closed_reason = coalesce(closed_reason, 'timeout')
   where status in ('active', 'reveal')
     and ends_at < now() - interval '15 minutes'
     and auth.uid() in (user_a, user_b);
end $$;

-- Atomic pairing. Serialised with an advisory lock so two people can never be
-- paired twice or deadlock each other. Returns a room id, or null while queued.
create or replace function public.join_queue(p_theme text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mine public.profiles%rowtype;
  my_age int;
  today date := public.ist_today();
  existing uuid;
  partner uuid;
  new_room uuid;
begin
  if me is null then
    raise exception 'Sign in to join the queue.' using errcode = '28000';
  end if;

  select * into mine from public.profiles where id = me;
  if not found then
    raise exception 'Create your profile before joining the room.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('same-page:queue'));
  perform public.close_stale_rooms();

  select r.id into existing
    from public.rooms r
   where me in (r.user_a, r.user_b) and r.status in ('active', 'reveal')
   order by r.started_at desc
   limit 1;
  if existing is not null then
    delete from public.queue_entries where user_id = me;
    return existing;
  end if;

  my_age := extract(year from age(current_date, mine.date_of_birth))::int;

  select q.user_id into partner
    from public.queue_entries q
    join public.profiles p on p.id = q.user_id
   where q.user_id <> me
     and q.night_date = today
     and p.gender = any (mine.seeking)
     and mine.gender = any (p.seeking)
     and extract(year from age(current_date, p.date_of_birth))::int between mine.age_min and mine.age_max
     and my_age between p.age_min and p.age_max
     and not exists (
       select 1 from public.matches m
        where (m.user_a = me and m.user_b = q.user_id) or (m.user_a = q.user_id and m.user_b = me)
     )
     and not exists (
       select 1 from public.rooms r
        where r.night_date = today and r.user_b is not null
          and ((r.user_a = me and r.user_b = q.user_id) or (r.user_a = q.user_id and r.user_b = me))
     )
   order by q.joined_at
   limit 1;

  if partner is not null then
    delete from public.queue_entries where user_id in (partner, me);
    insert into public.rooms (theme_title, user_a, user_b)
    values (p_theme, partner, me)
    returning id into new_room;
    return new_room;
  end if;

  insert into public.queue_entries (user_id, night_date)
  values (me, today)
  on conflict (user_id) do update set night_date = excluded.night_date;
  return null;
end $$;

create or replace function public.leave_queue()
returns void language sql security definer set search_path = public as $$
  delete from public.queue_entries where user_id = auth.uid();
$$;

-- Preview fallback when no compatible person is waiting: pair with a stand-in.
create or replace function public.start_persona_room(p_persona_id text, p_theme text, p_opening text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  existing uuid;
  new_room uuid;
begin
  if me is null then
    raise exception 'Sign in to start a room.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = me) then
    raise exception 'Create your profile before joining the room.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('same-page:queue'));
  delete from public.queue_entries where user_id = me;

  select r.id into existing
    from public.rooms r
   where me in (r.user_a, r.user_b) and r.status in ('active', 'reveal')
   order by r.started_at desc
   limit 1;
  if existing is not null then
    return existing;
  end if;

  insert into public.rooms (theme_title, user_a, persona_id)
  values (p_theme, me, p_persona_id)
  returning id into new_room;

  insert into public.room_messages (room_id, sender_kind, body)
  values (new_room, 'persona', left(btrim(p_opening), 500));

  return new_room;
end $$;

create or replace function public.send_room_message(p_room uuid, p_body text)
returns public.room_messages language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r public.rooms%rowtype;
  msg public.room_messages%rowtype;
  body text := btrim(coalesce(p_body, ''));
begin
  select * into r from public.rooms where id = p_room;
  if not found or me is null or me not in (r.user_a, coalesce(r.user_b, r.user_a)) then
    raise exception 'You are not in this room.' using errcode = '42501';
  end if;
  if r.status <> 'active' or now() > r.ends_at then
    raise exception 'This room has ended.' using errcode = 'P0001';
  end if;
  if char_length(body) = 0 then
    raise exception 'Enter a message before sending.' using errcode = '23514';
  end if;
  if public.has_contact_details(body) then
    raise exception 'Remove phone numbers, emails, or external links before sending.' using errcode = '23514';
  end if;

  insert into public.room_messages (room_id, sender_id, sender_kind, body)
  values (p_room, me, 'user', left(body, 500))
  returning * into msg;
  return msg;
end $$;

-- Stand-in replies, only inside your own preview room.
create or replace function public.post_persona_message(p_room uuid, p_body text)
returns public.room_messages language plpgsql security definer set search_path = public as $$
declare
  r public.rooms%rowtype;
  msg public.room_messages%rowtype;
begin
  select * into r from public.rooms where id = p_room;
  if not found or r.persona_id is null or r.user_a <> auth.uid() then
    raise exception 'Not a preview room you own.' using errcode = '42501';
  end if;
  if r.status <> 'active' or now() > r.ends_at then
    return null;
  end if;
  insert into public.room_messages (room_id, sender_kind, body)
  values (p_room, 'persona', left(btrim(p_body), 500))
  returning * into msg;
  return msg;
end $$;

create or replace function public.end_room(p_room uuid)
returns public.room_status language plpgsql security definer set search_path = public as $$
declare
  r public.rooms%rowtype;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or auth.uid() not in (r.user_a, coalesce(r.user_b, r.user_a)) then
    raise exception 'You are not in this room.' using errcode = '42501';
  end if;
  if r.status = 'active' then
    update public.rooms set status = 'reveal' where id = p_room;
    return 'reveal';
  end if;
  return r.status;
end $$;

create or replace function public.set_persona_agrees(p_room uuid, p_agrees boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.rooms
     set persona_agrees = p_agrees
   where id = p_room and persona_id is not null and user_a = auth.uid() and status in ('active', 'reveal');
end $$;

-- Private, atomic decision. Returns only 'pending', 'matched', or 'closed' —
-- never the other person's individual vote.
create or replace function public.cast_vote(p_room uuid, p_choice public.vote_choice, p_shared_signals text[] default '{}')
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r public.rooms%rowtype;
  yes_votes int;
  total_votes int;
  pa public.profiles%rowtype;
  pb public.profiles%rowtype;
  signals text[];
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or me is null or me not in (r.user_a, coalesce(r.user_b, r.user_a)) then
    raise exception 'You are not in this room.' using errcode = '42501';
  end if;
  if r.status = 'matched' then return 'matched'; end if;
  if r.status = 'closed' then return 'closed'; end if;

  insert into public.room_votes (room_id, user_id, choice)
  values (p_room, me, p_choice)
  on conflict (room_id, user_id) do nothing;

  if r.persona_id is not null then
    if p_choice = 'yes' and r.persona_agrees then
      update public.rooms set status = 'matched' where id = p_room;
      insert into public.matches (room_id, user_a, persona_id, theme_title, shared_signals)
      values (p_room, me, r.persona_id, r.theme_title, coalesce(p_shared_signals[1:5], '{}'))
      on conflict (room_id) do nothing;
      return 'matched';
    end if;
    update public.rooms set status = 'closed', closed_reason = 'no_mutual_yes' where id = p_room;
    return 'closed';
  end if;

  select count(*) filter (where choice = 'yes'), count(*)
    into yes_votes, total_votes
    from public.room_votes where room_id = p_room;

  if total_votes < 2 then
    update public.rooms set status = 'reveal' where id = p_room and status = 'active';
    return 'pending';
  end if;

  if yes_votes = 2 then
    select * into pa from public.profiles where id = r.user_a;
    select * into pb from public.profiles where id = r.user_b;
    signals := array(
      select s from (
        select unnest(pa.interests) as s
        intersect
        select unnest(pb.interests)
      ) shared
    );
    if pa.city = pb.city then signals := array_prepend('Both in ' || pa.city, signals); end if;
    if pa.intention = pb.intention then signals := array_append(signals, pa.intention); end if;

    update public.rooms set status = 'matched' where id = p_room;
    insert into public.matches (room_id, user_a, user_b, theme_title, shared_signals)
    values (p_room, r.user_a, r.user_b, r.theme_title, coalesce(signals[1:5], '{}'))
    on conflict (room_id) do nothing;
    return 'matched';
  end if;

  update public.rooms set status = 'closed', closed_reason = 'no_mutual_yes' where id = p_room;
  return 'closed';
end $$;

-- Preview only: undo a decision inside your own stand-in room.
create or replace function public.reset_persona_vote(p_room uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.rooms%rowtype;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or r.persona_id is null or r.user_a <> auth.uid() then
    raise exception 'Not a preview room you own.' using errcode = '42501';
  end if;
  if r.closed_reason = 'reported' then
    return;
  end if;
  delete from public.matches where room_id = p_room;
  delete from public.room_votes where room_id = p_room;
  update public.rooms set status = 'reveal', closed_reason = null where id = p_room;
end $$;

create or replace function public.report_room(p_room uuid, p_reason text, p_note text, p_phase text default 'room')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then
    raise exception 'Sign in to report.' using errcode = '28000';
  end if;
  if p_room is not null and not public.is_room_participant(p_room) then
    raise exception 'You are not in this room.' using errcode = '42501';
  end if;

  insert into public.reports (reporter_id, room_id, reason, note, phase)
  values (me, p_room, p_reason, left(coalesce(btrim(p_note), ''), 1000), coalesce(p_phase, 'room'))
  returning id into new_id;

  if p_room is not null then
    update public.rooms
       set status = 'closed', closed_reason = 'reported'
     where id = p_room and status <> 'closed';
    delete from public.matches where room_id = p_room;
  end if;
  return new_id;
end $$;

create or replace function public.send_match_message(p_match uuid, p_body text)
returns public.match_messages language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  m public.matches%rowtype;
  msg public.match_messages%rowtype;
  body text := btrim(coalesce(p_body, ''));
begin
  select * into m from public.matches where id = p_match;
  if not found or me is null or me not in (m.user_a, coalesce(m.user_b, m.user_a)) then
    raise exception 'You are not in this match.' using errcode = '42501';
  end if;
  if m.blocked_by is not null then
    raise exception 'This conversation is closed.' using errcode = 'P0001';
  end if;
  if char_length(body) = 0 then
    raise exception 'Enter a message before sending.' using errcode = '23514';
  end if;
  insert into public.match_messages (match_id, sender_id, sender_kind, body)
  values (p_match, me, 'user', left(body, 1000))
  returning * into msg;
  return msg;
end $$;

create or replace function public.post_persona_match_message(p_match uuid, p_body text)
returns public.match_messages language plpgsql security definer set search_path = public as $$
declare
  m public.matches%rowtype;
  msg public.match_messages%rowtype;
begin
  select * into m from public.matches where id = p_match;
  if not found or m.persona_id is null or m.user_a <> auth.uid() or m.blocked_by is not null then
    raise exception 'Not a preview match you own.' using errcode = '42501';
  end if;
  insert into public.match_messages (match_id, sender_kind, body)
  values (p_match, 'persona', left(btrim(p_body), 1000))
  returning * into msg;
  return msg;
end $$;

create or replace function public.block_match(p_match uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_match_participant(p_match) then
    raise exception 'You are not in this match.' using errcode = '42501';
  end if;
  update public.matches
     set blocked_by = auth.uid(), blocked_at = now()
   where id = p_match and blocked_by is null;
end $$;

-- Reveal-safe partner card. Only after a mutual yes, only for participants.
create or replace function public.get_match_partner(p_match uuid)
returns table (
  id uuid, name text, age int, city text, gender text, intention text,
  interests text[], bio text, wavelength jsonb
) language plpgsql stable security definer set search_path = public as $$
declare
  m public.matches%rowtype;
  other uuid;
begin
  select * into m from public.matches where matches.id = p_match;
  if not found or auth.uid() not in (m.user_a, coalesce(m.user_b, m.user_a)) or m.user_b is null then
    return;
  end if;
  other := case when m.user_a = auth.uid() then m.user_b else m.user_a end;
  return query
    select p.id, p.name, extract(year from age(current_date, p.date_of_birth))::int,
           p.city, p.gender, p.intention, p.interests, p.bio, p.wavelength
      from public.profiles p
     where p.id = other;
end $$;

-- Moderation workspace (admins only).
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'profiles', (select count(*) from public.profiles),
    'queued', (select count(*) from public.queue_entries where night_date = public.ist_today()),
    'active_rooms', (select count(*) from public.rooms where status = 'active' and ends_at > now()),
    'rooms_today', (select count(*) from public.rooms where night_date = public.ist_today()),
    'matches', (select count(*) from public.matches where blocked_by is null),
    'blocked', (select count(*) from public.matches where blocked_by is not null),
    'open_reports', (select count(*) from public.reports where status <> 'resolved')
  );
end $$;

-- Deletes the caller's account and everything attached to it.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first.' using errcode = '28000';
  end if;
  delete from auth.users where id = me;
end $$;

-- Execute rights: signed-in people only.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.ist_today(),
  public.is_admin(),
  public.is_room_participant(uuid),
  public.is_match_participant(uuid),
  public.close_stale_rooms(),
  public.join_queue(text),
  public.leave_queue(),
  public.start_persona_room(text, text, text),
  public.send_room_message(uuid, text),
  public.post_persona_message(uuid, text),
  public.end_room(uuid),
  public.set_persona_agrees(uuid, boolean),
  public.cast_vote(uuid, public.vote_choice, text[]),
  public.reset_persona_vote(uuid),
  public.report_room(uuid, text, text, text),
  public.send_match_message(uuid, text),
  public.post_persona_match_message(uuid, text),
  public.block_match(uuid),
  public.get_match_partner(uuid),
  public.admin_overview(),
  public.delete_my_account()
to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime (RLS still applies to every change event)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.rooms, public.room_messages, public.matches, public.match_messages;
