-- Shared, atomic rate limiting across all app instances.
create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 0,
  reset_at timestamptz not null
);

alter table public.rate_limits enable row level security;
-- No policies on purpose: this table is only touched by the security-definer function below.

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_reset timestamptz;
  v_count integer;
begin
  insert into public.rate_limits as rl (key, count, reset_at)
  values (p_key, 1, v_now + (p_window_ms || ' milliseconds')::interval)
  on conflict (key) do update
    set count = case when rl.reset_at <= v_now then 1 else rl.count + 1 end,
        reset_at = case when rl.reset_at <= v_now then v_now + (p_window_ms || ' milliseconds')::interval else rl.reset_at end
  returning rl.count, rl.reset_at into v_count, v_reset;

  return jsonb_build_object(
    'allowed', v_count <= p_limit,
    'retryAfterSec', case when v_count <= p_limit then 0 else greatest(1, ceil(extract(epoch from (v_reset - v_now)))::integer) end
  );
end;
$$;

grant execute on function public.consume_rate_limit(text, integer, integer) to anon, authenticated;
