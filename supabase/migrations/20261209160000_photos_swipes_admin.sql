-- Add user photo arrays, Tinder-style veiled swipes, and admin report resolution
alter table public.profiles
  add column if not exists photos text[] not null default '{}';

create table if not exists public.swipes (
  id uuid primary key default gen_random_uuid(),
  swiper_id uuid not null references public.profiles(id) on delete cascade,
  target_id text not null,
  action text not null check (action in ('like', 'super', 'pass')),
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (swiper_id, target_id)
);

alter table public.swipes enable row level security;

create policy "Users can manage their own swipes"
  on public.swipes for all
  using (auth.uid() = swiper_id)
  with check (auth.uid() = swiper_id);

create or replace function public.record_swipe(
  p_target_id text,
  p_action text,
  p_note text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  insert into public.swipes (swiper_id, target_id, action, note)
  values (auth.uid(), p_target_id, p_action, left(coalesce(p_note, ''), 240))
  on conflict (swiper_id, target_id)
  do update set
    action = excluded.action,
    note = excluded.note,
    created_at = now();
end;
$$;

create or replace function public.resolve_report(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden';
  end if;

  delete from public.reports where id = p_report_id;
end;
$$;

grant execute on function public.record_swipe(text, text, text) to authenticated;
grant execute on function public.resolve_report(uuid) to authenticated;

-- Public profile-photo bucket (images only; client uploads webp).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Profile photos are publicly readable" on storage.objects;
create policy "Profile photos are publicly readable"
  on storage.objects for select
  using (bucket_id = 'profile-photos');

drop policy if exists "Users upload own profile photos" on storage.objects;
create policy "Users upload own profile photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own profile photos" on storage.objects;
create policy "Users update own profile photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete own profile photos" on storage.objects;
create policy "Users delete own profile photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
