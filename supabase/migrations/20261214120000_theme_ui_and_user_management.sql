-- Theme UI + user management (additive). Apply before using new admin theme/user features.
alter table public.room_themes
  add column if not exists tagline text not null default '',
  add column if not exists icon text not null default '',
  add column if not exists accent_color text not null default '#e7b56f',
  add column if not exists accent_soft text not null default '#8fd3d8';

alter table public.profiles
  add column if not exists room_banned_until timestamptz;

-- Admin can read all profiles (already allowed by profiles: read own policy via is_admin()).

create or replace function public.admin_set_room_ban(p_user_id uuid, p_banned_until timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Cannot ban your own admin account';
  end if;
  update public.profiles set room_banned_until = p_banned_until where id = p_user_id;
end;
$$;

grant execute on function public.admin_set_room_ban(uuid, timestamptz) to authenticated;
