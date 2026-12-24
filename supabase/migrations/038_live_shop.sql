-- =====================================================================================
-- 038: Live shop
--
--   The catalogue existed only inside the app, so every Coin purchase failed on the live database
--   ("cosmetic is not available"). The 19 original items are inserted here. Existing rows are left
--   alone: from now on prices and visibility are managed from the admin shop page.
--
--   Since an admin can now change a price while a player is looking at the old one, the purchase
--   takes the price the player saw and refuses if it is different.
-- =====================================================================================
insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins, price_egp, preview_config_json, sort_order)
values
  ('mythic-gold', 'avatar_border', 'ذهبي أسطوري', 'Mythic Gold', 'mythic', null, 79, '{"stops":["#FDE68A","#F59E0B","#B45309"],"glow":"#FBBF24","ornament":"crown","animated":true}'::jsonb, 10),
  ('cyber-purple', 'avatar_border', 'بنفسجي سايبر', 'Cyber Purple', 'epic', null, 29, '{"stops":["#C4B5FD","#7C3AED","#4C1D95"],"glow":"#9333EA","ornament":"circuit","animated":true}'::jsonb, 20),
  ('crimson-flame', 'avatar_border', 'لهب قرمزي', 'Crimson Flame', 'legendary', null, 49, '{"stops":["#FCA5A5","#EF4444","#7F1D1D"],"glow":"#EF4444","ornament":"flame","animated":true}'::jsonb, 30),
  ('emerald-void', 'avatar_border', 'فراغ زمردي', 'Emerald Void', 'legendary', null, 49, '{"stops":["#6EE7B7","#10B981","#064E3B"],"glow":"#10B981","ornament":"void","animated":true}'::jsonb, 40),
  ('polished-steel', 'avatar_border', 'فولاذ لامع', 'Polished Steel', 'rare', 250, null, '{"stops":["#E2E8F0","#94A3B8","#475569"],"glow":"#94A3B8","ornament":"none"}'::jsonb, 50),
  ('obsidian-royal', 'profile_theme', 'أوبسيديان ملكي', 'Obsidian Royal', 'rare', 300, null, '{"stops":["#1E1B4B","#12101E","#09090F"],"glow":"#7C3AED"}'::jsonb, 10),
  ('purple-storm', 'profile_theme', 'عاصفة بنفسجي', 'Purple Storm', 'epic', null, 35, '{"stops":["#5B21B6","#2E1065","#09090F"],"glow":"#A855F7"}'::jsonb, 20),
  ('golden-throne', 'profile_theme', 'عرش الذهب', 'Golden Throne', 'legendary', null, 59, '{"stops":["#92400E","#3B2306","#09090F"],"glow":"#FBBF24"}'::jsonb, 30),
  ('crimson-arena', 'profile_theme', 'حلبة قرمزية', 'Crimson Arena', 'epic', null, 35, '{"stops":["#991B1B","#2A0A0A","#09090F"],"glow":"#EF4444"}'::jsonb, 40),
  ('emerald-jungle', 'profile_theme', 'أدغال الزمرد', 'Emerald Jungle', 'epic', null, 35, '{"stops":["#065F46","#022C22","#09090F"],"glow":"#10B981"}'::jsonb, 50),
  ('galaxy-stars', 'banner', 'نجوم المجرة', 'Galaxy Stars', 'epic', 500, null, '{"stops":["#312E81","#7C3AED","#09090F"],"glow":"#C4B5FD","ornament":"void"}'::jsonb, 10),
  ('golden-dawn', 'banner', 'شروق الذهب', 'Golden Dawn', 'legendary', null, 45, '{"stops":["#F59E0B","#7C2D12","#09090F"],"glow":"#FBBF24","ornament":"laurel"}'::jsonb, 20),
  ('jungle-king', 'title', 'ملك الجانجل', 'Jungle King', 'epic', 400, null, '{"textColor":"#6EE7B7","glow":"#10B981"}'::jsonb, 10),
  ('marksman-hunter', 'title', 'صياد الماركسمان', 'Marksman Hunter', 'rare', 200, null, '{"textColor":"#FCA5A5","glow":"#EF4444"}'::jsonb, 20),
  ('roam-legend', 'title', 'أسطورة الرومر', 'Roam Legend', 'legendary', 800, null, '{"textColor":"#93C5FD","glow":"#38BDF8"}'::jsonb, 30),
  ('draft-mastermind', 'title', 'عقل الدرافت', 'Draft Mastermind', 'mythic', null, 69, '{"textColor":"#FDE68A","glow":"#FBBF24"}'::jsonb, 40),
  ('meta-analyst', 'badge', 'محلل الميتا', 'Meta Analyst', 'rare', 150, null, '{"icon":"chart","stops":["#38BDF8","#1E3A8A"],"glow":"#38BDF8"}'::jsonb, 10),
  ('counter-master', 'badge', 'بطل الكاونتر', 'Counter Master', 'epic', 350, null, '{"icon":"shield","stops":["#C4B5FD","#5B21B6"],"glow":"#A855F7"}'::jsonb, 20),
  ('founder', 'badge', 'مؤسس', 'Founder', 'mythic', null, null, '{"icon":"crown","stops":["#FDE68A","#B45309"],"glow":"#FBBF24"}'::jsonb, 30)
on conflict (slug) do nothing;

drop function public.purchase_cosmetic_with_coins(uuid, text);
create or replace function public.purchase_cosmetic_with_coins(
  p_cosmetic_id uuid, p_idempotency_key text, p_expected_price integer default null)
returns public.user_cosmetics
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_item public.cosmetic_items;
  v_owned public.user_cosmetics;
  v_ref text;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,64}$' then
    raise exception 'invalid idempotency key' using errcode = 'check_violation';
  end if;
  v_ref := 'coins:' || v_user::text || ':' || p_idempotency_key;

  -- Serialise this player's purchases (parallel requests wait here).
  insert into public.wallets (user_id) values (v_user) on conflict (user_id) do nothing;
  perform 1 from public.wallets where user_id = v_user for update;

  -- Replay of a finished request: return the item it bought, never charge again.
  if exists (select 1 from public.wallet_transactions where external_ref = v_ref) then
    select uc.* into v_owned from public.user_cosmetics uc
      join public.wallet_transactions t on t.cosmetic_id = uc.cosmetic_id and t.user_id = uc.user_id
      where t.external_ref = v_ref;
    return v_owned;
  end if;

  select * into v_item from public.cosmetic_items
    where id = p_cosmetic_id and is_active and deleted_at is null;
  if v_item.id is null then
    raise exception 'cosmetic is not available' using errcode = 'no_data_found';
  end if;
  if v_item.price_coins is null then
    raise exception 'cosmetic cannot be bought with coins' using errcode = 'check_violation';
  end if;
  -- The player must never pay a price other than the one shown.
  if p_expected_price is not null and p_expected_price <> v_item.price_coins then
    raise exception 'price changed' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.user_cosmetics where user_id = v_user and cosmetic_id = v_item.id) then
    raise exception 'already owned' using errcode = 'unique_violation';
  end if;

  perform public.apply_wallet_delta(v_user, 'cosmetic_purchase', -v_item.price_coins, 0, v_item.id, v_ref, v_item.slug);
  insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source)
    values (v_user, v_item.id, v_item.type, 'coins_purchase')
    returning * into v_owned;
  return v_owned;
end;
$$;
revoke all on function public.purchase_cosmetic_with_coins(uuid, text, integer) from public, anon;
grant execute on function public.purchase_cosmetic_with_coins(uuid, text, integer) to authenticated;
