-- `photos` was added after the core schema's column-level grants, so every
-- profile save (which includes photos) failed with "permission denied".
grant insert (photos), update (photos) on public.profiles to authenticated;
