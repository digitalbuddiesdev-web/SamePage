-- Room quantity sharding for high-concurrency group rooms.
-- Admins create ONE room template and set room_quantity (1..200).
-- Users are placed atomically into the least-full shard (1..room_quantity)
-- so each Realtime channel stays small and fast even under heavy load.

alter table public.group_rooms
  add column if not exists room_quantity integer not null default 1
  check (room_quantity >= 1 and room_quantity <= 200);

alter table public.group_room_members
  add column if not exists shard_index integer not null default 1
  check (shard_index >= 1);

-- Fast lookups for shard occupancy & message history under load.
create index if not exists idx_group_room_members_room_shard
  on public.group_room_members (room_id, shard_index);

create index if not exists idx_group_room_messages_room_created
  on public.group_room_messages (room_id, created_at desc);

-- Atomic shard assignment: avoids race conditions when hundreds of users join at once.
create or replace function public.join_group_room_sharded(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_room record;
  v_existing_shard integer;
  v_chosen_shard integer;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Serialize joins per room template for accurate seat counts.
  perform pg_advisory_xact_lock(hashtext(p_room_id::text));

  select id, user_limit, room_quantity, is_active
    into v_room
    from public.group_rooms
   where id = p_room_id;

  if v_room.id is null or not v_room.is_active then
    raise exception 'Room is unavailable';
  end if;

  -- Already seated? Return existing shard.
  select shard_index
    into v_existing_shard
    from public.group_room_members
   where room_id = p_room_id and user_id = v_user_id
   limit 1;

  if v_existing_shard is not null then
    select count(*)::int
      into v_member_count
      from public.group_room_members
     where room_id = p_room_id and shard_index = v_existing_shard;

    return jsonb_build_object(
      'room_id', p_room_id,
      'shard_index', v_existing_shard,
      'member_count', v_member_count,
      'user_limit', v_room.user_limit,
      'room_quantity', v_room.room_quantity
    );
  end if;

  -- Pick the least-occupied shard that still has an open seat.
  with shards as (
    select gs as shard_index
      from generate_series(1, v_room.room_quantity) as gs
  ),
  counts as (
    select s.shard_index, count(m.user_id)::int as cnt
      from shards s
      left join public.group_room_members m
        on m.room_id = p_room_id and m.shard_index = s.shard_index
     group by s.shard_index
  )
  select shard_index, cnt
    into v_chosen_shard, v_member_count
    from counts
   where cnt < v_room.user_limit
   order by cnt asc, shard_index asc
   limit 1;

  if v_chosen_shard is null then
    raise exception 'All instances of this room are currently full';
  end if;

  insert into public.group_room_members (room_id, user_id, shard_index)
  values (p_room_id, v_user_id, v_chosen_shard)
  on conflict (room_id, user_id) do update
    set shard_index = excluded.shard_index;

  return jsonb_build_object(
    'room_id', p_room_id,
    'shard_index', v_chosen_shard,
    'member_count', v_member_count + 1,
    'user_limit', v_room.user_limit,
    'room_quantity', v_room.room_quantity
  );
end;
$$;

grant execute on function public.join_group_room_sharded(uuid) to authenticated;
