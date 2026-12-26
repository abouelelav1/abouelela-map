-- =====================================================================================
-- 062: Borders in the leaderboard (owner request 2026-12-26)
--
--   `get_worn_borders`: the frame each listed player wears, in one call. A hidden profile returns nothing.
-- =====================================================================================
create or replace function public.get_worn_borders(p_player_numbers bigint[])
returns table (player_number bigint, cosmetic_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.player_number, uc.cosmetic_id
  from public.profiles p
  join public.user_cosmetics uc on uc.user_id = p.id and uc.is_equipped and uc.cosmetic_type = 'avatar_border'
  where p.player_number = any (p_player_numbers[1:100])
    and public.can_view_profile(p.id);
$$;
revoke all on function public.get_worn_borders(bigint[]) from public;
grant execute on function public.get_worn_borders(bigint[]) to anon, authenticated;

-- The name the owner chose for the winged frame of 060.
update public.cosmetic_items set name_ar = 'إطار حنين الملكي' where slug = 'border-haneen' and name_ar = 'إطار حنين';
