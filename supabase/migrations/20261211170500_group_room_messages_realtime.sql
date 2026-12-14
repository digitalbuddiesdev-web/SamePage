do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname='public' and tablename='group_room_messages'
  ) then
    alter publication supabase_realtime add table public.group_room_messages;
  end if;
end $$;
