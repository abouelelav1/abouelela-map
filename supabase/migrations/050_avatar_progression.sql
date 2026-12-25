-- =====================================================================================
-- 050: Shadow warrior — gear unlocked by playing
--
--   * cosmetic_items.unlock   What a player must reach to take the item for free:
--                             {"kind": "level" | "missions" | "streak" | "achievements", "value": n}.
--                             Such an item has no price. The rest is bought with earned Coins as before.
--   * claim_cosmetic          Gives the item after checking the player's real progress here.
--   * get_unlock_progress     The numbers behind the progress bars.
--   * get_player_loadout      What a player wears, for his public card.
--   * 48 items                Six slots, name styles and covers, from common to SSSR.
-- =====================================================================================

alter table public.cosmetic_items add column unlock jsonb;
alter table public.cosmetic_items add constraint cosmetic_items_unlock_check check (
  unlock is null or (
    jsonb_typeof(unlock) = 'object'
    and coalesce(unlock ->> 'kind', '') in ('level', 'missions', 'streak', 'achievements')
    and coalesce(unlock ->> 'value', '') ~ '^[1-9][0-9]{0,4}$'
    -- One way to get an item: earned for free, or a price.
    and price_coins is null and price_egp is null));

-- A player's own number for each kind of requirement.
create or replace function public._unlock_value(p_user uuid, p_kind text)
returns integer
language sql
stable
set search_path = ''
as $$
  select case p_kind
    when 'level' then public.player_level(coalesce((select w.xp_balance from public.wallets w where w.user_id = p_user), 0))
    when 'missions' then (select count(*)::int from public.user_mission_progress m where m.user_id = p_user and m.claimed_at is not null)
    when 'streak' then coalesce((select s.longest_streak from public.user_streaks s where s.user_id = p_user), 0)
    when 'achievements' then (select count(*)::int from public.user_achievements a where a.user_id = p_user)
    else 0
  end;
$$;
revoke all on function public._unlock_value(uuid, text) from public, anon, authenticated;

create or replace function public.get_unlock_progress()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  return jsonb_build_object(
    'level', public._unlock_value(v_me, 'level'),
    'missions', public._unlock_value(v_me, 'missions'),
    'streak', public._unlock_value(v_me, 'streak'),
    'achievements', public._unlock_value(v_me, 'achievements'));
end;
$$;
revoke all on function public.get_unlock_progress() from public, anon;
grant execute on function public.get_unlock_progress() to authenticated;

create or replace function public.claim_cosmetic(p_cosmetic_id uuid)
returns public.user_cosmetics
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_item public.cosmetic_items;
  v_owned public.user_cosmetics;
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if public.is_user_suspended(v_me) then
    raise exception 'account suspended' using errcode = 'insufficient_privilege';
  end if;
  select * into v_item from public.cosmetic_items where id = p_cosmetic_id and is_active and deleted_at is null;
  if v_item.id is null or v_item.unlock is null then
    raise exception 'cosmetic is not available' using errcode = 'no_data_found';
  end if;
  if public._unlock_value(v_me, v_item.unlock ->> 'kind') < (v_item.unlock ->> 'value')::integer then
    raise exception 'not unlocked yet' using errcode = 'check_violation';
  end if;
  insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source)
    values (v_me, v_item.id, v_item.type, 'reward')
    on conflict (user_id, cosmetic_id) do nothing
    returning * into v_owned;
  if v_owned.user_id is null then
    raise exception 'already owned' using errcode = 'unique_violation';
  end if;
  return v_owned;
end;
$$;
revoke all on function public.claim_cosmetic(uuid) from public, anon;
grant execute on function public.claim_cosmetic(uuid) to authenticated;

create or replace function public.get_player_loadout(p_player_number bigint)
returns table (cosmetic_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select uc.cosmetic_id
  from public.profiles p
  join public.user_cosmetics uc on uc.user_id = p.id and uc.is_equipped
  where p.player_number = p_player_number
    and public.can_view_profile(p.id);
$$;
revoke all on function public.get_player_loadout(bigint) from public;
grant execute on function public.get_player_loadout(bigint) to anon, authenticated;

insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins, unlock, preview_config_json, sort_order)
select v.slug, v.type::public.cosmetic_type, v.name_ar, v.name_en, v.rarity::public.cosmetic_rarity, v.price_coins::integer, v.unlock::jsonb, v.config::jsonb, v.sort_order
from (values
  ('helmet-common', 'helmet', 'خوذة المبتدئ', 'Recruit Helm', 'common', null, '{"kind":"level","value":1}', '{"stops":["#CBD5E1","#475569"],"glow":"#94A3B8","art":"helmet-common"}', 100),
  ('helmet-rare', 'helmet', 'خوذة الصقيع', 'Frost Helm', 'rare', null, '{"kind":"level","value":5}', '{"stops":["#7DD3FC","#1D4ED8"],"glow":"#38BDF8","art":"helmet-rare","animationConfig":{"kind":"shimmer","durationMs":2600}}', 110),
  ('helmet-epic', 'helmet', 'خوذة الظل', 'Shadow Helm', 'epic', null, '{"kind":"level","value":12}', '{"stops":["#C4B5FD","#6D28D9"],"glow":"#A855F7","art":"helmet-epic","animationConfig":{"kind":"shimmer","durationMs":2600}}', 120),
  ('helmet-legendary', 'helmet', 'خوذة الجمر', 'Ember Helm', 'legendary', null, '{"kind":"missions","value":60}', '{"stops":["#FDBA74","#C2410C"],"glow":"#F97316","art":"helmet-legendary","animationConfig":{"kind":"shimmer","durationMs":2600}}', 130),
  ('helmet-mythic', 'helmet', 'خوذة الدم', 'Blood Helm', 'mythic', null, '{"kind":"level","value":30}', '{"stops":["#FCA5A5","#B91C1C"],"glow":"#F43F5E","art":"helmet-mythic","animationConfig":{"kind":"shimmer","durationMs":2600}}', 140),
  ('helmet-sssr', 'helmet', 'خوذة التاج الذهبي', 'Golden Crown Helm', 'sssr', null, '{"kind":"level","value":50}', '{"stops":["#FDE68A","#EA580C"],"glow":"#FBBF24","art":"helmet-sssr","animationConfig":{"kind":"shimmer","durationMs":2600}}', 150),
  ('armor-common', 'armor', 'درع الحديد', 'Iron Plate', 'common', null, '{"kind":"level","value":2}', '{"stops":["#CBD5E1","#475569"],"glow":"#94A3B8","art":"armor-common"}', 100),
  ('armor-rare', 'armor', 'درع النهر', 'River Plate', 'rare', null, '{"kind":"missions","value":10}', '{"stops":["#7DD3FC","#1D4ED8"],"glow":"#38BDF8","art":"armor-rare","animationConfig":{"kind":"shimmer","durationMs":3000}}', 110),
  ('armor-epic', 'armor', 'درع النجم', 'Star Plate', 'epic', null, '{"kind":"level","value":15}', '{"stops":["#C4B5FD","#6D28D9"],"glow":"#A855F7","art":"armor-epic","animationConfig":{"kind":"shimmer","durationMs":3000}}', 120),
  ('armor-legendary', 'armor', 'درع البركان', 'Volcano Plate', 'legendary', 1500, null, '{"stops":["#FDBA74","#C2410C"],"glow":"#F97316","art":"armor-legendary","animationConfig":{"kind":"shimmer","durationMs":3000}}', 130),
  ('armor-mythic', 'armor', 'درع القرمزي', 'Crimson Plate', 'mythic', null, '{"kind":"missions","value":150}', '{"stops":["#FCA5A5","#B91C1C"],"glow":"#F43F5E","art":"armor-mythic","animationConfig":{"kind":"shimmer","durationMs":3000}}', 140),
  ('armor-sssr', 'armor', 'درع الإمبراطور', 'Emperor Plate', 'sssr', null, '{"kind":"level","value":60}', '{"stops":["#FDE68A","#EA580C"],"glow":"#FBBF24","art":"armor-sssr","animationConfig":{"kind":"shimmer","durationMs":3000}}', 150),
  ('weapon-common', 'weapon', 'سيف التدريب', 'Training Sword', 'common', null, '{"kind":"level","value":3}', '{"stops":["#CBD5E1","#475569"],"glow":"#94A3B8","art":"weapon-common"}', 100),
  ('weapon-rare', 'weapon', 'نصل المد', 'Tide Blade', 'rare', 300, null, '{"stops":["#7DD3FC","#1D4ED8"],"glow":"#38BDF8","art":"weapon-rare","animationConfig":{"kind":"sway","durationMs":2400,"amplitude":3}}', 110),
  ('weapon-epic', 'weapon', 'نصل الليل', 'Night Blade', 'epic', null, '{"kind":"missions","value":40}', '{"stops":["#C4B5FD","#6D28D9"],"glow":"#A855F7","art":"weapon-epic","animationConfig":{"kind":"sway","durationMs":2400,"amplitude":3}}', 120),
  ('weapon-legendary', 'weapon', 'سيف اللهب', 'Flame Sword', 'legendary', null, '{"kind":"level","value":25}', '{"stops":["#FDBA74","#C2410C"],"glow":"#F97316","art":"weapon-legendary","animationConfig":{"kind":"sway","durationMs":2400,"amplitude":3}}', 130),
  ('weapon-mythic', 'weapon', 'نصل الفوضى', 'Chaos Blade', 'mythic', 3000, null, '{"stops":["#FCA5A5","#B91C1C"],"glow":"#F43F5E","art":"weapon-mythic","animationConfig":{"kind":"sway","durationMs":2400,"amplitude":3}}', 140),
  ('weapon-sssr', 'weapon', 'سيف الأسطورة', 'Sword of Legend', 'sssr', null, '{"kind":"missions","value":300}', '{"stops":["#FDE68A","#EA580C"],"glow":"#FBBF24","art":"weapon-sssr","animationConfig":{"kind":"sway","durationMs":2400,"amplitude":3}}', 150),
  ('wings-common', 'wings', 'أجنحة الرماد', 'Ash Wings', 'common', null, '{"kind":"missions","value":3}', '{"stops":["#CBD5E1","#475569"],"glow":"#94A3B8","art":"wings-common"}', 100),
  ('wings-rare', 'wings', 'أجنحة السما', 'Sky Wings', 'rare', null, '{"kind":"level","value":8}', '{"stops":["#7DD3FC","#1D4ED8"],"glow":"#38BDF8","art":"wings-rare","animationConfig":{"kind":"flap","durationMs":1800,"amplitude":0.05}}', 110),
  ('wings-epic', 'wings', 'أجنحة الغسق', 'Dusk Wings', 'epic', 900, null, '{"stops":["#C4B5FD","#6D28D9"],"glow":"#A855F7","art":"wings-epic","animationConfig":{"kind":"flap","durationMs":1800,"amplitude":0.05}}', 120),
  ('wings-legendary', 'wings', 'أجنحة العنقاء', 'Phoenix Wings', 'legendary', null, '{"kind":"level","value":32}', '{"stops":["#FDBA74","#C2410C"],"glow":"#F97316","art":"wings-legendary","animationConfig":{"kind":"flap","durationMs":1800,"amplitude":0.05}}', 130),
  ('wings-mythic', 'wings', 'أجنحة الهاوية', 'Abyss Wings', 'mythic', null, '{"kind":"achievements","value":10}', '{"stops":["#FCA5A5","#B91C1C"],"glow":"#F43F5E","art":"wings-mythic","animationConfig":{"kind":"flap","durationMs":1800,"amplitude":0.05}}', 140),
  ('wings-sssr', 'wings', 'أجنحة الشمس', 'Sun Wings', 'sssr', null, '{"kind":"level","value":70}', '{"stops":["#FDE68A","#EA580C"],"glow":"#FBBF24","art":"wings-sssr","animationConfig":{"kind":"flap","durationMs":1800,"amplitude":0.05}}', 150),
  ('aura-common', 'aura', 'هالة الدخان', 'Smoke Aura', 'common', null, '{"kind":"missions","value":5}', '{"stops":["#CBD5E1","#475569"],"glow":"#94A3B8","art":"aura-common"}', 100),
  ('aura-rare', 'aura', 'هالة الموج', 'Wave Aura', 'rare', null, '{"kind":"streak","value":5}', '{"stops":["#7DD3FC","#1D4ED8"],"glow":"#38BDF8","art":"aura-rare","animationConfig":{"kind":"pulse","durationMs":2000,"amplitude":0.08}}', 110),
  ('aura-epic', 'aura', 'هالة الروح', 'Spirit Aura', 'epic', null, '{"kind":"level","value":20}', '{"stops":["#C4B5FD","#6D28D9"],"glow":"#A855F7","art":"aura-epic","animationConfig":{"kind":"pulse","durationMs":2000,"amplitude":0.08}}', 120),
  ('aura-legendary', 'aura', 'هالة النار', 'Fire Aura', 'legendary', null, '{"kind":"streak","value":21}', '{"stops":["#FDBA74","#C2410C"],"glow":"#F97316","art":"aura-legendary","animationConfig":{"kind":"pulse","durationMs":2000,"amplitude":0.08}}', 130),
  ('aura-mythic', 'aura', 'هالة الغضب', 'Rage Aura', 'mythic', 4000, null, '{"stops":["#FCA5A5","#B91C1C"],"glow":"#F43F5E","art":"aura-mythic","animationConfig":{"kind":"pulse","durationMs":2000,"amplitude":0.08}}', 140),
  ('aura-sssr', 'aura', 'هالة النور', 'Light Aura', 'sssr', null, '{"kind":"level","value":75}', '{"stops":["#FDE68A","#EA580C"],"glow":"#FBBF24","art":"aura-sssr","animationConfig":{"kind":"pulse","durationMs":2000,"amplitude":0.08}}', 150),
  ('frame-common', 'avatar_border', 'إطار الفولاذ', 'Steel Frame', 'common', null, '{"kind":"level","value":4}', '{"stops":["#CBD5E1","#475569"],"glow":"#94A3B8","art":"frame-common","shape":"square"}', 100),
  ('frame-rare', 'avatar_border', 'إطار الجليد', 'Ice Frame', 'rare', null, '{"kind":"missions","value":15}', '{"stops":["#7DD3FC","#1D4ED8"],"glow":"#38BDF8","art":"frame-rare","shape":"square"}', 110),
  ('frame-epic', 'avatar_border', 'إطار الأرجوان', 'Violet Frame', 'epic', null, '{"kind":"level","value":18}', '{"stops":["#C4B5FD","#6D28D9"],"glow":"#A855F7","art":"frame-epic","shape":"square","animated":true}', 120),
  ('frame-legendary', 'avatar_border', 'إطار الغروب', 'Sunset Frame', 'legendary', null, '{"kind":"streak","value":14}', '{"stops":["#FDBA74","#C2410C"],"glow":"#F97316","art":"frame-legendary","shape":"square","animated":true}', 130),
  ('frame-mythic', 'avatar_border', 'إطار الياقوت', 'Ruby Frame', 'mythic', null, '{"kind":"missions","value":120}', '{"stops":["#FCA5A5","#B91C1C"],"glow":"#F43F5E","art":"frame-mythic","shape":"square","animated":true}', 140),
  ('frame-sssr', 'avatar_border', 'إطار الذهب الملكي', 'Royal Gold Frame', 'sssr', null, '{"kind":"level","value":65}', '{"stops":["#FDE68A","#EA580C"],"glow":"#FBBF24","art":"frame-sssr","shape":"square","animated":true}', 150),
  ('name-common', 'name_style', 'اسم فضي', 'Silver Name', 'common', null, '{"kind":"level","value":2}', '{"stops":["#CBD5E1","#94A3B8"],"glow":"#94A3B8","textColor":"#CBD5E1"}', 100),
  ('name-rare', 'name_style', 'اسم جليدي', 'Ice Name', 'rare', 200, null, '{"stops":["#7DD3FC","#38BDF8"],"glow":"#38BDF8","textColor":"#7DD3FC","animated":true}', 110),
  ('name-epic', 'name_style', 'اسم سحري', 'Arcane Name', 'epic', null, '{"kind":"level","value":10}', '{"stops":["#C4B5FD","#A855F7"],"glow":"#A855F7","textColor":"#C4B5FD","animated":true}', 120),
  ('name-legendary', 'name_style', 'اسم ناري', 'Fire Name', 'legendary', 1200, null, '{"stops":["#FDBA74","#F97316"],"glow":"#F97316","textColor":"#FDBA74","animated":true}', 130),
  ('name-mythic', 'name_style', 'اسم قرمزي', 'Crimson Name', 'mythic', null, '{"kind":"streak","value":30}', '{"stops":["#FCA5A5","#F43F5E"],"glow":"#F43F5E","textColor":"#FCA5A5","animated":true}', 140),
  ('name-sssr', 'name_style', 'اسم ذهبي SSSR', 'SSSR Gold Name', 'sssr', null, '{"kind":"level","value":55}', '{"stops":["#FDE68A","#FBBF24"],"glow":"#FBBF24","textColor":"#FDE68A","animated":true}', 150),
  ('cover-common', 'banner', 'ليل هادي', 'Quiet Night', 'common', null, '{"kind":"level","value":1}', '{"stops":["#1E293B","#0F172A","#09090F"],"glow":"#94A3B8","particles":"stars","animated":true}', 100),
  ('cover-rare', 'banner', 'شفق الشمال', 'Northern Lights', 'rare', null, '{"kind":"missions","value":8}', '{"stops":["#0E7490","#1E3A8A","#09090F"],"glow":"#38BDF8","particles":"snow","animated":true}', 110),
  ('cover-epic', 'banner', 'دوامة المجرة', 'Galaxy Swirl', 'epic', null, '{"kind":"level","value":14}', '{"stops":["#6D28D9","#2E1065","#09090F"],"glow":"#A855F7","particles":"stars","animated":true}', 120),
  ('cover-legendary', 'banner', 'مطر الشرر', 'Spark Rain', 'legendary', 1000, null, '{"stops":["#C2410C","#431407","#09090F"],"glow":"#F97316","particles":"embers","animated":true}', 130),
  ('cover-mythic', 'banner', 'فوهة البركان', 'Volcano Mouth', 'mythic', 2000, null, '{"stops":["#BE123C","#3F0A16","#09090F"],"glow":"#F43F5E","particles":"embers","animated":true}', 140),
  ('cover-sssr', 'banner', 'مجرة الذهب', 'Golden Galaxy', 'sssr', null, '{"kind":"level","value":45}', '{"stops":["#B45309","#4C1D95","#09090F"],"glow":"#FBBF24","particles":"sparks","animated":true}', 150)
) as v (slug, type, name_ar, name_en, rarity, price_coins, unlock, config, sort_order)
on conflict (slug) do nothing;
