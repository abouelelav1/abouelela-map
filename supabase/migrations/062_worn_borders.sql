-- =====================================================================================
-- 062: Borders in the leaderboard, and the ADMIN frame for new team members (owner request 2026-12-26)
--
--   * `get_worn_borders`: the frame each listed player wears, in one call. A hidden profile returns nothing.
--   * A new team member owns the ADMIN frame at once (059 gave it only to the team of that day). He puts it on himself.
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

create or replace function public.admin_roles_give_staff_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_cosmetics (user_id, cosmetic_id, source)
    select p.id, i.id, 'grant' from public.profiles p, public.cosmetic_items i
    where p.id = new.user_id and i.preview_config_json @> '{"staffOnly":true}' and i.deleted_at is null
  on conflict (user_id, cosmetic_id) do nothing;
  return null;
end;
$$;
revoke all on function public.admin_roles_give_staff_items() from public, anon, authenticated;
create trigger admin_roles_give_staff_items_trg after insert on public.admin_roles
  for each row execute function public.admin_roles_give_staff_items();

-- The name the owner chose for the winged frame of 060.
update public.cosmetic_items set name_ar = 'إطار حنين الملكي' where slug = 'border-haneen' and name_ar = 'إطار حنين';
