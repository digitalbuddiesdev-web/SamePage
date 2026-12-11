-- Strong multi-factor compatibility matching + security hardening
-- 1) Limit profile photos array size & payload length to prevent row bloat
create or replace function public.enforce_profile_photo_limits()
returns trigger
language plpgsql
as $$
declare
  p text;
begin
  if coalesce(array_length(new.photos, 1), 0) > 6 then
    raise exception 'Maximum of 6 profile photos allowed.';
  end if;

  foreach p in array coalesce(new.photos, '{}') loop
    if length(p) > 350000 then
      raise exception 'Each profile photo must be under 350 KB.';
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists trg_profiles_photo_limits on public.profiles;
create trigger trg_profiles_photo_limits
  before insert or update on public.profiles
  for each row execute function public.enforce_profile_photo_limits();

-- 2) Stronger SQL contact-detail guardrail (blocks zero-width chars, handles, spaced phones)
create or replace function public.has_contact_details(p_body text)
returns boolean
language sql
immutable
as $$
  select
    regexp_replace(coalesce(p_body, ''), '[\u200B-\u200D\uFEFF]', '', 'g') ~* '([^\s@]+@[^\s@]+\.[^\s@]{2,}|https?://|www\.|instagram\.com|t\.me|wa\.me|snapchat|whatsapp|(?:^|\s)@[a-z0-9_.]{3,30}\b)'
    or length(regexp_replace(coalesce(p_body, ''), '\D', '', 'g')) >= 10;
$$;

-- 3) Multi-factor compatibility score between two profiles
create or replace function public.compatibility_score(
  a public.profiles,
  b public.profiles
)
returns int
language plpgsql
immutable
as $$
declare
  score int := 0;
  shared_interests int := 0;
  deck_matches int := 0;
  k text;
begin
  -- City proximity (15 pts)
  if a.city = b.city then
    score := score + 15;
  end if;

  -- Intention alignment (25 pts exact, 16 pts open)
  if a.intention = b.intention then
    score := score + 25;
  elsif a.intention = 'Open to either' or b.intention = 'Open to either' then
    score := score + 16;
  end if;

  -- Shared interests (up to 25 pts)
  select count(*) into shared_interests
    from unnest(coalesce(a.interests, '{}')) i
   where i = any(coalesce(b.interests, '{}'));
  score := score + least(25, shared_interests * 6);

  -- Wavelength deck & scenario overlap (up to 30 pts)
  if a.wavelength is not null and b.wavelength is not null then
    for k in select jsonb_object_keys(coalesce(a.wavelength->'deck', '{}'::jsonb)) loop
      if (a.wavelength->'deck'->>k) = (b.wavelength->'deck'->>k) then
        deck_matches := deck_matches + 1;
      end if;
    end loop;
    for k in select jsonb_object_keys(coalesce(a.wavelength->'scenarios', '{}'::jsonb)) loop
      if (a.wavelength->'scenarios'->>k) = (b.wavelength->'scenarios'->>k) then
        deck_matches := deck_matches + 1;
      end if;
    end loop;
    score := score + least(30, deck_matches * 6);
  end if;

  return score;
end;
$$;

-- 4) Upgrade atomic join_queue to pair by highest compatibility_score and exclude reported/blocked pairs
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
     and not exists (
       select 1 from public.reports rep
        where (rep.reporter_id = me and rep.room_id in (select r2.id from public.rooms r2 where q.user_id in (r2.user_a, r2.user_b)))
           or (rep.reporter_id = q.user_id and rep.room_id in (select r3.id from public.rooms r3 where me in (r3.user_a, r3.user_b)))
     )
   order by public.compatibility_score(mine, p) desc, q.joined_at asc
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
