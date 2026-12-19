-- =====================================================================================
-- MOBA PRO — Migration 017: Google Play-only payments, coins retired, one push-token table
--
-- Owner decision (2026-12-16): payments follow Google Play policy.
--   * Digital goods in the app (cosmetics, Pro Pass) are sold ONLY through Google Play
--     Billing. The InstaPay / Vodafone Cash / Fawry web checkout and receipt uploads are
--     removed (014 added admin approval of web orders; it is dropped here).
--   * No virtual currency: coin balances, coin prices and coin purchases are removed.
--     XP stays (progress, not money) and is earned from missions or admin grants.
--   * Tournaments are free to enter (no real-money entry fees / prize gambling).
--   * Purchases are fulfilled only by `complete_google_play_order` (014), called by the
--     `verify-google-play-receipt` Edge Function with the service role after Google confirms
--     the purchase token. Players can no longer insert payment orders themselves.
--   * 014 and 016 both created a push-token table; `push_tokens` (016, written through
--     `upsert_push_token`) is kept and `user_push_tokens` (014, unused) is merged into it.
--
-- Old rows are kept for history: the new checks are NOT VALID, so they apply to new and
-- changed rows only.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1. Coins retired
-- -------------------------------------------------------------------------------------
drop function if exists public.purchase_cosmetic_with_coins(uuid);
drop function if exists public.credit_wallet(uuid, public.wallet_txn_kind, integer, integer, text, text);

alter table public.cosmetic_items drop column if exists price_coins;

-- The wallet only tracks XP now.
alter table public.wallets drop column if exists coins_balance;
alter table public.wallet_transactions drop column if exists coins_delta;
alter table public.wallet_transactions drop column if exists coins_balance_after;
alter table public.wallet_transactions
  add constraint wallet_transactions_xp_only check (xp_delta <> 0) not valid;

comment on table public.wallets is 'Player XP balance (MOBA PRO has no virtual currency).';

-- Same signature as 002 so existing callers (claim_mission_reward) keep working; coins are refused.
create or replace function public.apply_wallet_delta(
  p_user_id uuid,
  p_kind public.wallet_txn_kind,
  p_coins integer,
  p_xp integer,
  p_cosmetic_id uuid,
  p_external_ref text,
  p_note text
)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.wallets;
  txn public.wallet_transactions;
begin
  if coalesce(p_coins, 0) <> 0 then
    raise exception 'coins are retired' using errcode = 'check_violation';
  end if;
  if coalesce(p_xp, 0) = 0 then
    raise exception 'xp delta required' using errcode = 'check_violation';
  end if;
  insert into public.wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into w from public.wallets where user_id = p_user_id for update;
  if w.xp_balance + p_xp < 0 then
    raise exception 'insufficient xp' using errcode = 'check_violation';
  end if;
  update public.wallets set xp_balance = xp_balance + p_xp where user_id = p_user_id returning * into w;
  insert into public.wallet_transactions (user_id, kind, xp_delta, xp_balance_after, cosmetic_id, external_ref, note, created_by)
  values (p_user_id, p_kind, p_xp, w.xp_balance, p_cosmetic_id, p_external_ref, p_note, (select auth.uid()))
  returning * into txn;
  return txn;
end;
$$;
revoke all on function public.apply_wallet_delta(uuid, public.wallet_txn_kind, integer, integer, uuid, text, text) from public, anon, authenticated;

-- Super admin / backend: XP grants and corrections (events, compensation).
create or replace function public.grant_xp(p_user_id uuid, p_xp integer, p_note text default null, p_external_ref text default null)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  return public.apply_wallet_delta(p_user_id, case when p_xp > 0 then 'reward' else 'admin_adjustment' end::public.wallet_txn_kind,
    0, p_xp, null, p_external_ref, p_note);
end;
$$;
revoke all on function public.grant_xp(uuid, integer, text, text) from public, anon;
grant execute on function public.grant_xp(uuid, integer, text, text) to authenticated;

-- -------------------------------------------------------------------------------------
-- 2. Payment orders: Google Play Billing only
-- -------------------------------------------------------------------------------------
drop function if exists public.approve_web_payment_order(uuid, text, text);
drop function if exists public.reject_web_payment_order(uuid, text);

-- Orders are created by the service role only (Edge Function after Google verification).
drop policy if exists "Users create pending payment orders" on public.payment_orders;

alter table public.payment_orders
  add constraint payment_orders_google_play_only check (channel = 'google_play_billing') not valid,
  add constraint payment_orders_digital_goods_only check (product_type in ('cosmetic', 'pro_pass')) not valid,
  add constraint payment_orders_no_receipts check (receipt_url is null) not valid,
  add constraint payment_orders_play_status check (status in ('pending', 'verified', 'completed', 'rejected', 'refunded')) not valid;

comment on table public.payment_orders is
  'Google Play Billing purchases, written only by complete_google_play_order (service role) after Google confirms the purchase token.';

-- Fulfillment: cosmetics only for now (Pro Pass entitlement comes with the Play adapter).
create or replace function public._fulfill_payment_order(p_order public.payment_orders)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cosmetic_id uuid;
  v_cosmetic_price numeric(10, 2);
begin
  if p_order.channel <> 'google_play_billing' then
    raise exception 'only Google Play orders can be fulfilled' using errcode = 'check_violation';
  end if;
  if p_order.product_type = 'cosmetic' then
    select ci.id, ci.price_egp
      into v_cosmetic_id, v_cosmetic_price
      from public.cosmetic_items ci
     where (ci.slug = p_order.product_ref_id or ci.id::text = p_order.product_ref_id)
       and ci.is_active = true
       and ci.deleted_at is null;
    if v_cosmetic_id is null or v_cosmetic_price is null then
      raise exception 'cosmetic item is not for sale' using errcode = 'check_violation';
    end if;
    if p_order.amount_egp < v_cosmetic_price then
      raise exception 'order amount is below cosmetic catalog price' using errcode = 'check_violation';
    end if;
    insert into public.user_cosmetics (user_id, cosmetic_id, source)
    values (p_order.user_id, v_cosmetic_id, 'store_purchase'::public.cosmetic_source)
    on conflict (user_id, cosmetic_id) do nothing;
  else
    raise exception 'fulfillment for product_type "%" is not enabled yet', p_order.product_type
      using errcode = 'feature_not_supported';
  end if;
end;
$$;
revoke all on function public._fulfill_payment_order(public.payment_orders) from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- 3. Tournaments are free to enter
-- -------------------------------------------------------------------------------------
alter table public.tournaments
  add constraint tournaments_free_entry check (entry_fee_egp = 0) not valid;
comment on column public.tournaments.entry_fee_egp is
  'Always 0: MOBA PRO tournaments are free to enter (Google Play real-money gaming policy).';

-- -------------------------------------------------------------------------------------
-- 4. One push-token table
-- -------------------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.user_push_tokens') is not null then
    insert into public.push_tokens (user_id, expo_push_token, platform, enabled, created_at, updated_at)
    select distinct on (u.expo_push_token) u.user_id, u.expo_push_token, u.platform, u.enabled, u.created_at, u.updated_at
      from public.user_push_tokens u
     where u.expo_push_token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$'
     order by u.expo_push_token, u.updated_at desc
    on conflict (expo_push_token) do nothing;
    drop table public.user_push_tokens;
  end if;
end;
$$;
