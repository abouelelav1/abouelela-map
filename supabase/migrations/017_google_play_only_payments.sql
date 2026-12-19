-- =====================================================================================
-- MOBA PRO — Migration 017: Google Play-only payments, earn-only Coins, one push-token table
--
-- Owner decision (2026-12-16): payments follow Google Play policy.
--   * Digital goods in the app (cosmetics, Pro Pass) are sold ONLY through Google Play
--     Billing. The InstaPay / Vodafone Cash / Fawry web checkout and receipt uploads are
--     removed (014 added admin approval of web orders; it is dropped here).
--   * Coins are earned only (owner decision 2026-12-19) and spent on coin-priced cosmetics on
--     the server; they are never sold for money. XP is progress only.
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
-- 1. Economy: earn-only Coins (owner decision 2026-12-19)
--    * Coins are earned only (missions, tournaments, achievements, events). They can never be
--      bought, sold, transferred or cashed out ('store_credit' is refused).
--    * Each cosmetic has ONE price: Coins (price_coins) OR Google Play (price_egp), or none
--      (reward-only). Coin purchases run on the server with a row lock on the wallet and an
--      idempotency key, so a replayed or parallel request cannot spend twice or grant twice.
--    * The ledger (wallet_transactions) is append-only.
-- -------------------------------------------------------------------------------------
drop function if exists public.credit_wallet(uuid, public.wallet_txn_kind, integer, integer, text, text);
drop function if exists public.purchase_cosmetic_with_coins(uuid);

-- One price currency per item (existing rows that have both lose the coin price).
update public.cosmetic_items set price_coins = null where price_coins is not null and price_egp is not null;
alter table public.cosmetic_items
  add constraint cosmetic_items_single_currency check (price_coins is null or price_egp is null);

alter table public.wallet_transactions
  add constraint wallet_transactions_no_bought_coins check (kind <> 'store_credit') not valid;

-- Append-only ledger: nobody (admins included) edits or deletes a transaction.
create or replace function public.wallet_transactions_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'wallet transactions are append-only' using errcode = 'insufficient_privilege';
end;
$$;
drop trigger if exists wallet_transactions_immutable_trg on public.wallet_transactions;
create trigger wallet_transactions_immutable_trg
  before update or delete on public.wallet_transactions
  for each row execute function public.wallet_transactions_immutable();

-- Missions can pay Coins as well as XP.
alter table public.xp_missions
  add column if not exists coins_reward integer not null default 0 check (coins_reward between 0 and 10000);

create or replace function public.claim_mission_reward(p_mission_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_mission public.xp_missions;
  v_row public.user_mission_progress;
  v_period text;
begin
  select * into v_mission from public.xp_missions where id = p_mission_id;
  if v_user is null or v_mission.id is null then
    raise exception 'mission not found' using errcode = 'no_data_found';
  end if;
  v_period := public.mission_period_key(v_mission.cadence);
  select * into v_row from public.user_mission_progress
    where user_id = v_user and mission_id = p_mission_id and period_key = v_period
    for update;
  if v_row.completed_at is null then
    raise exception 'mission is not completed yet' using errcode = 'check_violation';
  end if;
  if v_row.claimed_at is not null then
    raise exception 'reward already claimed' using errcode = 'unique_violation';
  end if;
  update public.user_mission_progress set claimed_at = now(), updated_at = now()
    where user_id = v_user and mission_id = p_mission_id and period_key = v_period;
  if v_mission.xp_reward > 0 or v_mission.coins_reward > 0 then
    perform public.apply_wallet_delta(
      v_user, 'reward', v_mission.coins_reward, v_mission.xp_reward, null,
      'mission:' || p_mission_id::text || ':' || v_period, 'Mission: ' || v_mission.slug
    );
  end if;
  return v_mission.xp_reward;
end;
$$;

-- Super admin / backend: rewards (tournament prizes, achievements, events) and corrections.
-- p_reference makes the grant idempotent (e.g. 'tournament:<id>:winner:<user>').
create or replace function public.grant_reward(
  p_user_id uuid,
  p_coins integer,
  p_xp integer,
  p_reference text,
  p_note text default null
)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.wallet_transactions;
begin
  if not public.is_super_admin() and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_reference is null or char_length(btrim(p_reference)) < 3 then
    raise exception 'a unique reference is required' using errcode = 'check_violation';
  end if;
  select * into v_existing from public.wallet_transactions where external_ref = btrim(p_reference);
  if v_existing.id is not null then
    return v_existing;
  end if;
  return public.apply_wallet_delta(
    p_user_id,
    case when coalesce(p_coins, 0) >= 0 and coalesce(p_xp, 0) >= 0 then 'reward' else 'admin_adjustment' end::public.wallet_txn_kind,
    coalesce(p_coins, 0), coalesce(p_xp, 0), null, btrim(p_reference), p_note
  );
end;
$$;
revoke all on function public.grant_reward(uuid, integer, integer, text, text) from public, anon;
grant execute on function public.grant_reward(uuid, integer, integer, text, text) to authenticated;

-- Coin purchase: the client sends the item id and an idempotency key, nothing else.
-- Price, availability and balance come from the database inside one transaction.
create or replace function public.purchase_cosmetic_with_coins(p_cosmetic_id uuid, p_idempotency_key text)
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
revoke all on function public.purchase_cosmetic_with_coins(uuid, text) from public, anon;
grant execute on function public.purchase_cosmetic_with_coins(uuid, text) to authenticated;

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
