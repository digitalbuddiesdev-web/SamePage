-- PostgREST .upsert() compiles to:
--   INSERT INTO public.profiles (id, ...) VALUES (...)
--   ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id, ...
-- PostgreSQL checks UPDATE privilege on every column in DO UPDATE SET,
-- including `id`. RLS policy "profiles: update own" already enforces
-- `using (id = auth.uid()) with check (id = auth.uid())`.
grant update (id) on public.profiles to authenticated;
