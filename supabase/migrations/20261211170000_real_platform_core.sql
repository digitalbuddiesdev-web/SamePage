-- Real platform core additive migration (themes, themed 1:1 queue, group rooms)
-- Safe to review before applying. Does NOT drop existing tables.

alter table public.profiles
  add column if not exists is_admin boolean not null default false;

create table if not exists public.room_themes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  kind text not null check (kind in ('blind_date_1to1','group')),
  description text not null default '',
  user_limit integer not null default 2 check (user_limit >= 2 and user_limit <= 500),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.group_rooms (
  id uuid primary key default gen_random_uuid(),
  theme_id uuid references public.room_themes(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  user_limit integer not null default 20 check (user_limit >= 2 and user_limit <= 500),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.group_room_members (
  room_id uuid not null references public.group_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member','moderator')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.group_room_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.group_rooms(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 800),
  created_at timestamptz not null default now()
);

create table if not exists public.group_room_reports (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.group_rooms(id) on delete set null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.queue_entries add column if not exists theme_id uuid references public.room_themes(id) on delete set null;
alter table public.queue_entries add column if not exists theme_title text not null default 'tonight';
alter table public.rooms add column if not exists theme_id uuid references public.room_themes(id) on delete set null;

alter table public.room_themes enable row level security;
alter table public.group_rooms enable row level security;
alter table public.group_room_members enable row level security;
alter table public.group_room_messages enable row level security;
alter table public.group_room_reports enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true);
$$;

-- room themes: readable active themes, admin writes
drop policy if exists "themes_select_active" on public.room_themes;
create policy "themes_select_active" on public.room_themes for select using (is_active = true or public.is_admin());
drop policy if exists "themes_admin_insert" on public.room_themes;
create policy "themes_admin_insert" on public.room_themes for insert with check (public.is_admin());
drop policy if exists "themes_admin_update" on public.room_themes;
create policy "themes_admin_update" on public.room_themes for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "themes_admin_delete" on public.room_themes;
create policy "themes_admin_delete" on public.room_themes for delete using (public.is_admin());

-- group rooms
drop policy if exists "group_rooms_select" on public.group_rooms;
create policy "group_rooms_select" on public.group_rooms for select using (is_active = true or public.is_admin());
drop policy if exists "group_rooms_admin_insert" on public.group_rooms;
create policy "group_rooms_admin_insert" on public.group_rooms for insert with check (public.is_admin());
drop policy if exists "group_rooms_admin_update" on public.group_rooms;
create policy "group_rooms_admin_update" on public.group_rooms for update using (public.is_admin()) with check (public.is_admin());

-- members
drop policy if exists "group_members_select" on public.group_room_members;
create policy "group_members_select" on public.group_room_members for select
  using (auth.uid() = user_id or public.is_admin() or exists (select 1 from public.group_room_members m where m.room_id = group_room_members.room_id and m.user_id = auth.uid()));
drop policy if exists "group_members_insert_self" on public.group_room_members;
create policy "group_members_insert_self" on public.group_room_members for insert with check (auth.uid() = user_id);
drop policy if exists "group_members_delete_self" on public.group_room_members;
create policy "group_members_delete_self" on public.group_room_members for delete using (auth.uid() = user_id or public.is_admin());

-- messages (members can read/write; saved)
drop policy if exists "group_messages_select" on public.group_room_messages;
create policy "group_messages_select" on public.group_room_messages for select
  using (public.is_admin() or exists (select 1 from public.group_room_members m where m.room_id = group_room_messages.room_id and m.user_id = auth.uid()));
drop policy if exists "group_messages_insert_member" on public.group_room_messages;
create policy "group_messages_insert_member" on public.group_room_messages for insert
  with check (auth.uid() = sender_id and exists (select 1 from public.group_room_members m where m.room_id = group_room_messages.room_id and m.user_id = auth.uid()));

-- reports
drop policy if exists "group_reports_insert" on public.group_room_reports;
create policy "group_reports_insert" on public.group_room_reports for insert with check (auth.uid() = reporter_id);
drop policy if exists "group_reports_select_admin" on public.group_room_reports;
create policy "group_reports_select_admin" on public.group_room_reports for select using (public.is_admin() or reporter_id = auth.uid());

-- helper RPCs for group rooms
create or replace function public.join_group_room(p_room uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_limit int; v_count int; v_active boolean;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select user_limit, is_active into v_limit, v_active from public.group_rooms where id = p_room;
  if not found or not v_active then raise exception 'Room not available'; end if;
  select count(*) into v_count from public.group_room_members where room_id = p_room;
  if exists (select 1 from public.group_room_members where room_id = p_room and user_id = auth.uid()) then return; end if;
  if v_count >= v_limit then raise exception 'Room is full'; end if;
  insert into public.group_room_members(room_id, user_id) values (p_room, auth.uid()) on conflict do nothing;
end; $$;

create or replace function public.leave_group_room(p_room uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.group_room_members where room_id = p_room and user_id = auth.uid();
$$;

create or replace function public.send_group_room_message(p_room uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if public.has_contact_details(p_body) then raise exception 'Contact details are not allowed in rooms'; end if;
  if not exists (select 1 from public.group_room_members m where m.room_id = p_room and m.user_id = auth.uid()) then
    raise exception 'Join the room first';
  end if;
  insert into public.group_room_messages(room_id, sender_id, body) values (p_room, auth.uid(), trim(p_body));
end; $$;

-- Themed 1:1 queue: keep existing join_queue signature but prefer a themed variant.
create or replace function public.join_queue_themed(p_theme text, p_theme_id uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_other uuid;
  v_room uuid;
  v_limit int := 2;
  v_active int := 0;
begin
  if v_user is null then raise exception 'Not authenticated'; end if;
  if p_theme_id is not null then
    select user_limit into v_limit from public.room_themes where id = p_theme_id and is_active = true and kind = 'blind_date_1to1';
    if not found then raise exception 'Theme not available'; end if;
    select count(*) into v_active from public.queue_entries q where q.theme_id = p_theme_id;
    -- count users already in active/reveal rooms for this theme as occupying slots
    v_active := v_active + (select count(*) from public.rooms r where r.theme_id = p_theme_id and r.status in ('active','reveal')) * 2;
    if v_active >= v_limit then raise exception 'Theme is full'; end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('samepage:join_queue'));
  perform public.close_stale_rooms();

  if exists (select 1 from public.profiles p where p.id = v_user and p.room_banned_until is not null and p.room_banned_until > now()) then
    raise exception 'Temporarily blocked from rooms';
  end if;

  select r.id into v_room from public.rooms r
  where (r.user_a = v_user or r.user_b = v_user) and r.status in ('active','reveal')
  order by r.started_at desc limit 1;
  if v_room is not null then return v_room; end if;

  insert into public.queue_entries (user_id, theme_title, theme_id)
  values (v_user, coalesce(nullif(trim(p_theme),''), 'tonight'), p_theme_id)
  on conflict (user_id) do update set theme_title = excluded.theme_title, theme_id = excluded.theme_id, joined_at = now();

  select q.user_id into v_other
  from public.queue_entries q
  join public.profiles p on p.id = q.user_id
  where q.user_id <> v_user
    and (p.room_banned_until is null or p.room_banned_until <= now())
    and (p_theme_id is null or q.theme_id = p_theme_id)
    and (p_theme_id is not null or q.theme_title = coalesce(nullif(trim(p_theme),''), 'tonight'))
    and not exists (select 1 from public.user_blocks b where (b.blocker = v_user and b.blocked = q.user_id) or (b.blocker = q.user_id and b.blocked = v_user))
  order by q.joined_at asc
  limit 1
  for update skip locked;

  if v_other is null then return null; end if;

  insert into public.rooms (user_a, user_b, theme_title, theme_id)
  values (least(v_user, v_other), greatest(v_user, v_other), coalesce(nullif(trim(p_theme),''), 'tonight'), p_theme_id)
  returning id into v_room;

  delete from public.queue_entries where user_id in (v_user, v_other);
  return v_room;
end; $$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.join_group_room(uuid) to authenticated;
grant execute on function public.leave_group_room(uuid) to authenticated;
grant execute on function public.send_group_room_message(uuid, text) to authenticated;
grant execute on function public.join_queue_themed(text, uuid) to authenticated;
