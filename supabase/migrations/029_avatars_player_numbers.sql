-- =====================================================================================
-- 029: Profile photos + player numbers starting at #1 (owner decision 2026-12-20).
--
--   * Player numbers are renumbered from 10001.. to 1.. (same order) and new players continue
--     from the next free number. The number still never changes after this one-time move.
--   * Public `avatars` bucket: each player uploads to "<user id>/avatar-<n>.<ext>" (≤ 2 MB,
--     jpeg/png/webp). profiles.avatar_url stores that storage path (not a URL), checked so it
--     can only point into the player's own folder.
--   * get_xp_leaderboard also returns avatar_path.
-- =====================================================================================

-- 1. Player numbers from #1 ----------------------------------------------------------------
alter table public.profiles disable trigger profiles_player_number_guard_trg;
update public.profiles set player_number = player_number - 10000 where player_number > 10000;
alter table public.profiles enable trigger profiles_player_number_guard_trg;

do $$
declare
  v_next bigint;
begin
  select coalesce(max(player_number), 0) + 1 into v_next from public.profiles;
  execute format('alter table public.profiles alter column player_number set start with 1');
  execute format('alter table public.profiles alter column player_number restart with %s', v_next);
end;
$$;

-- 2. Avatars -----------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: owner upload" on storage.objects;
create policy "avatars: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars: public read" on storage.objects;
create policy "avatars: public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');
drop policy if exists "avatars: owner delete" on storage.objects;
create policy "avatars: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));

update public.profiles set avatar_url = null
  where avatar_url is not null and avatar_url !~ ('^' || id::text || '/avatar-[A-Za-z0-9_-]{1,40}\.(jpg|jpeg|png|webp)$');
alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_url is null or avatar_url ~ ('^' || id::text || '/avatar-[A-Za-z0-9_-]{1,40}\.(jpg|jpeg|png|webp)$'));

-- 3. Leaderboard with avatars ------------------------------------------------------------------
drop function if exists public.get_xp_leaderboard(integer);
create function public.get_xp_leaderboard(p_limit integer default 50)
returns table (rank bigint, player_number bigint, display_name text, country_code text, level integer, xp integer, avatar_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    rank() over (order by w.xp_balance desc),
    p.player_number,
    p.display_name,
    p.country_code::text,
    public.player_level(w.xp_balance),
    w.xp_balance,
    p.avatar_url
  from public.wallets w
  join public.profiles p on p.id = w.user_id
  where w.xp_balance > 0
    and p.show_on_leaderboard
    and p.profile_visibility <> 'private'
    and not public.is_user_suspended(p.id)
  order by w.xp_balance desc, p.player_number
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.get_xp_leaderboard(integer) from public;
grant execute on function public.get_xp_leaderboard(integer) to anon, authenticated;
