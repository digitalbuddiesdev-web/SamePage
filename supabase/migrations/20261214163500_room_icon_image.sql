-- Add custom room/theme icon image URL support and a dedicated storage bucket.

alter table public.room_themes
  add column if not exists icon_url text;

alter table public.group_rooms
  add column if not exists icon_url text;

-- Public read, admin-only write storage bucket for room/theme icons.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'room-icons',
  'room-icons',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

drop policy if exists "room_icons_public_read" on storage.objects;
create policy "room_icons_public_read"
  on storage.objects for select
  using (bucket_id = 'room-icons');

drop policy if exists "room_icons_admin_insert" on storage.objects;
create policy "room_icons_admin_insert"
  on storage.objects for insert
  with check (bucket_id = 'room-icons' and public.is_admin());

drop policy if exists "room_icons_admin_update" on storage.objects;
create policy "room_icons_admin_update"
  on storage.objects for update
  using (bucket_id = 'room-icons' and public.is_admin())
  with check (bucket_id = 'room-icons' and public.is_admin());

drop policy if exists "room_icons_admin_delete" on storage.objects;
create policy "room_icons_admin_delete"
  on storage.objects for delete
  using (bucket_id = 'room-icons' and public.is_admin());
