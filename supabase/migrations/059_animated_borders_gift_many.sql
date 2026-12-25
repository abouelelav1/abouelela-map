-- =====================================================================================
-- 059: Two moving frames, and several gifts at once (owner request 2026-12-25)
--
--   * "Queen of Ice" (SSSR): no price yet, so it is a gift or a prize until the owner sets one in the shop page.
--   * "ADMIN": for the team only. The database refuses it to anyone else, so no player can pass for an admin,
--     and it goes away with the admin role.
--   * `admin_grant_cosmetics`: one call for many items; all of them are given, or none.
-- =====================================================================================
insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, preview_config_json, sort_order) values
  ('border-queen-of-ice', 'avatar_border', 'ملكة الجليد', 'Queen of Ice', 'sssr', '{"stops":["#BAE6FD","#7C3AED"],"glow":"#7DD3FC","art":"border_queen_of_ice","shape":"round","animated":true}', 300),
  ('border-admin', 'avatar_border', 'إطار الأدمن', 'ADMIN', 'sssr', '{"stops":["#FBBF24","#7C3AED"],"glow":"#A855F7","art":"border_admin","shape":"round","animated":true,"staffOnly":true}', 310)
on conflict (slug) do nothing;

create or replace function public.user_cosmetics_staff_only()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.cosmetic_items where id = new.cosmetic_id and preview_config_json @> '{"staffOnly":true}')
    and not exists (select 1 from public.admin_roles where user_id = new.user_id) then
    raise exception 'this item is for the team only' using errcode = 'check_violation', hint = 'staff_only';
  end if;
  return new;
end;
$$;
create trigger user_cosmetics_staff_only_ins before insert on public.user_cosmetics
  for each row execute function public.user_cosmetics_staff_only();
create trigger user_cosmetics_staff_only_wear before update of is_equipped, cosmetic_id on public.user_cosmetics
  for each row when (new.is_equipped) execute function public.user_cosmetics_staff_only();

create or replace function public.admin_roles_drop_staff_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.user_cosmetics uc using public.cosmetic_items i
    where uc.user_id = old.user_id and i.id = uc.cosmetic_id and i.preview_config_json @> '{"staffOnly":true}';
  return null;
end;
$$;
create trigger admin_roles_drop_staff_items_trg after delete on public.admin_roles
  for each row execute function public.admin_roles_drop_staff_items();

-- Gives every chosen item the player does not have yet, and returns the ids that were new to him.
create or replace function public.admin_grant_cosmetics(p_user_id uuid, p_cosmetic_ids uuid[], p_reason text)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_given uuid[] := '{}';
begin
  perform public._admin_manage_guard(p_user_id);
  if coalesce(cardinality(p_cosmetic_ids), 0) not between 1 and 100 then
    raise exception 'choose 1 to 100 items' using errcode = 'check_violation', hint = 'bad_item';
  end if;
  for v_id in select distinct x from unnest(p_cosmetic_ids) x loop
    if public.admin_grant_cosmetic(p_user_id, v_id, p_reason) then
      v_given := v_given || v_id;
    end if;
  end loop;
  return v_given;
end;
$$;

revoke all on function public.user_cosmetics_staff_only(), public.admin_roles_drop_staff_items() from public, anon, authenticated;
revoke all on function public.admin_grant_cosmetics(uuid, uuid[], text) from public, anon;
grant execute on function public.admin_grant_cosmetics(uuid, uuid[], text) to authenticated;

-- Today's team gets the ADMIN frame; nobody is dressed in it.
insert into public.user_cosmetics (user_id, cosmetic_id, source)
  select r.user_id, i.id, 'grant' from public.admin_roles r
  join public.profiles p on p.id = r.user_id
  join public.cosmetic_items i on i.slug = 'border-admin'
on conflict (user_id, cosmetic_id) do nothing;
