-- =====================================================================================
-- 036: Public views are read-only
--
--   public_profiles is a simple view, so Postgres makes it writable. It runs as its owner (it has
--   to, so guests can see the names of players with public builds) and therefore skips the RLS of
--   `profiles`. Supabase's default privileges had also granted INSERT / UPDATE / DELETE on it to
--   guests. Together, anyone with the public key could rename or delete the profile of every player
--   who had published a build. Reading stays as it was.
-- =====================================================================================
revoke all on public.public_profiles from anon, authenticated;
revoke all on public.public_equipped_cosmetics from anon, authenticated;
grant select on public.public_profiles to anon, authenticated;
grant select on public.public_equipped_cosmetics to anon, authenticated;

-- Trigger functions are never called directly.
revoke all on function public.block_suspended_actor() from public, anon, authenticated;
revoke all on function public.profiles_showcase_guard() from public, anon, authenticated;
revoke all on function public.user_follows_limit() from public, anon, authenticated;
