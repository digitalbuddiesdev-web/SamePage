-- Tables added after the core schema's blanket revoke kept Supabase's default
-- broad grants. Their writes go through SECURITY DEFINER RPCs, so clients need
-- no direct write privilege. Admin edits to themes/rooms are RLS-gated by
-- is_admin() on the authenticated client; anon must never write them.
revoke insert, update, delete on
  public.group_room_members, public.group_room_messages, public.group_room_reports,
  public.swipes, public.rate_limits
from anon, authenticated;

revoke insert, update, delete on public.room_themes, public.group_rooms from anon;
