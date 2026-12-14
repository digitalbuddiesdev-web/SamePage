-- Fix 401 "permission denied for function is_admin" on public SELECT queries
-- for room_themes, group_rooms, and storage.objects (room-icons).
-- When anon users query active rooms/themes, Postgres evaluates the RLS policy
-- expression which calls public.is_admin(). Granting EXECUTE lets anon pass
-- safely while public.is_admin() still returns false when auth.uid() is null.

grant execute on function public.is_admin() to anon, authenticated;

-- Also ensure anon can read active room_themes and group_rooms directly.
grant select on table public.room_themes to anon, authenticated;
grant select on table public.group_rooms to anon, authenticated;
