-- =====================================================================================
-- 064: A check beside verified players (owner request 2026-12-26)
--
--   Blue ('verified'): the account is verified. That still happens once and does not run out (055).
--   Green ('season'): it was verified, or verified again, in this season. The season is the one the missions
--   use: a quarter of the year on Cairo time. When it ends the check turns blue until the player renews.
-- =====================================================================================
create or replace function public.get_account_marks(p_player_numbers bigint[])
returns table (player_number bigint, mark text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.player_number,
    case when bool_or(public.mission_period_key('season', v.verified_at) = public.mission_period_key('season', now())) then 'season' else 'verified' end
  from public.profiles p
  join public.player_verifications v on v.user_id = p.id and v.status = 'approved' and v.expires_at > now()
  where p.player_number = any (p_player_numbers[1:100])
    and public.can_view_profile(p.id)
  group by p.player_number;
$$;
revoke all on function public.get_account_marks(bigint[]) from public;
grant execute on function public.get_account_marks(bigint[]) to anon, authenticated;
