-- Close active rooms past their 7-minute window and stale reveal rooms.
-- SECURITY DEFINER so it can run unattended (pg_cron/service role) without an end-user auth.uid().
create or replace function public.close_stale_rooms()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.rooms
     set status = 'reveal'
   where status = 'active'
     and ends_at < now();

  update public.rooms
     set status = 'closed', closed_reason = coalesce(closed_reason, 'timeout')
   where status = 'reveal'
     and ends_at < now() - interval '15 minutes';
end $$;

-- Atomic pairing. Serialised with an advisory lock so two people can never be paired twice.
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

grant execute on function public.close_stale_rooms() to authenticated;


create or replace function public.has_contact_details(p_body text)
returns boolean
language sql
immutable
as $fn$
  select
    regexp_replace(coalesce(p_body, ''), '[\u200B-\u200D\uFEFF]', '', 'g') ~* $re$([^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}|https?://|www\\.|instagram\\.com|t\\.me|wa\\.me|snapchat|whatsapp|discord\\.gg|(^|[^A-Za-z0-9_])@[A-Za-z0-9_.]{3,30}([^A-Za-z0-9_]|$)|[A-Za-z0-9._%+-]+\\s*(\\[at\\]|\\(at\\)|@)\\s*[A-Za-z0-9.-]+\\s*(\\[dot\\]|\\(dot\\)|\\.)\\s*[A-Za-z]{2,}|(^|[^A-Za-z0-9])(ig|insta|snap|tg|telegram|wa)\\s*[:=\\-]\\s*[A-Za-z0-9_.]{2,})$re$
    or length(regexp_replace(coalesce(p_body, ''), '\D', '', 'g')) >= 10;
$fn$;
