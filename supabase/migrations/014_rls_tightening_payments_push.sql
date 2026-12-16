-- =====================================================================================
-- MOBA PRO — Migration 014:
--   1) RLS tightening on has_active_verification & tournament_matches direct updates
--   2) Real-money Payment Fulfillment RPCs (Google Play Billing + Web InstaPay/Fawry)
--      with server-side ownership/price verification & automatic tournament promotion
--   3) Expo Push Notifications token registry (`user_push_tokens`)
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1. RLS Tightening
-- -------------------------------------------------------------------------------------

-- Restrict direct client calls to has_active_verification so arbitrary users cannot
-- probe other players' verification status. Inside SECURITY DEFINER RPCs (like
-- register_for_tournament checking a 5-player roster), current_user is the function
-- owner ('postgres'), not 'authenticated', so team registration continues to work.
create or replace function public.has_active_verification(p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
begin
  if current_user = 'authenticated'
     and v_caller is not null
     and v_caller <> p_user_id
     and not public.is_admin() then
    return false;
  end if;

  return exists (
    select 1
    from public.player_verifications v
    where v.user_id = p_user_id
      and v.status = 'approved'
      and v.expires_at > now()
  );
end;
$$;

-- Prevent direct authenticated UPDATEs on tournament_matches from altering scores,
-- winner, participants, or match status — direct UPDATE is strictly limited to
-- scheduling (`scheduled_at`). Competitive results MUST flow through audited RPCs.
create or replace function public.tournament_matches_direct_update_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- SECURITY DEFINER RPCs run as table owner (not 'authenticated'); allow them.
  if current_user <> 'authenticated' then
    return new;
  end if;

  if new.tournament_id is distinct from old.tournament_id
     or new.round is distinct from old.round
     or new.position is distinct from old.position
     or new.participant_a is distinct from old.participant_a
     or new.participant_b is distinct from old.participant_b
     or new.score_a is distinct from old.score_a
     or new.score_b is distinct from old.score_b
     or new.winner_id is distinct from old.winner_id
     or new.status is distinct from old.status
     or new.next_match_id is distinct from old.next_match_id
     or new.next_slot is distinct from old.next_slot
     or new.confirmed_at is distinct from old.confirmed_at then
    raise exception 'match outcomes must be updated via audited match RPCs; direct update only supports scheduled_at'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

drop trigger if exists tournament_matches_direct_update_guard_trg on public.tournament_matches;
create trigger tournament_matches_direct_update_guard_trg
  before update on public.tournament_matches
  for each row execute function public.tournament_matches_direct_update_guard();

revoke all on function public.tournament_matches_direct_update_guard() from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- 2. Real-Money Payment Fulfillment RPCs (Zero Virtual Coins)
-- -------------------------------------------------------------------------------------

-- Helper: fulfills a verified real-money order with strict ownership & catalog price checks.
create or replace function public._fulfill_payment_order(p_order public.payment_orders)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cosmetic_id uuid;
  v_cosmetic_price numeric(10, 2);
  v_reg_id uuid;
  v_entry_fee numeric(10, 2);
begin
  if p_order.product_type = 'tournament_entry' then
    select r.id, t.entry_fee_egp
      into v_reg_id, v_entry_fee
      from public.tournament_registrations r
      join public.tournaments t on t.id = r.tournament_id
     where r.id::text = p_order.product_ref_id
       and r.user_id = p_order.user_id
       and r.status = 'pending_payment'
       for update of r;

    if v_reg_id is null then
      raise exception 'matching pending tournament registration not found for order owner'
        using errcode = 'check_violation';
    end if;
    if p_order.amount_egp < v_entry_fee then
      raise exception 'order amount is below tournament entry fee'
        using errcode = 'check_violation';
    end if;

    update public.tournament_registrations
       set status = 'registered',
           payment_order_id = p_order.id,
           updated_at = now()
     where id = v_reg_id;

  elsif p_order.product_type = 'cosmetic' then
    select ci.id, ci.price_egp
      into v_cosmetic_id, v_cosmetic_price
      from public.cosmetic_items ci
     where (ci.slug = p_order.product_ref_id or ci.id::text = p_order.product_ref_id)
       and ci.is_active = true
       and ci.deleted_at is null;

    if v_cosmetic_id is null or v_cosmetic_price is null then
      raise exception 'cosmetic item is not available for real-money purchase'
        using errcode = 'check_violation';
    end if;
    if p_order.amount_egp < v_cosmetic_price then
      raise exception 'order amount is below cosmetic catalog price'
        using errcode = 'check_violation';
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

-- Admin: approve a Web Checkout order (InstaPay / Vodafone Cash / Fawry) after inspecting receipt.
create or replace function public.approve_web_payment_order(
  p_order_id uuid,
  p_external_ref text,
  p_notes text default null
)
returns public.payment_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.payment_orders;
  v_ref text := nullif(btrim(p_external_ref), '');
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  if v_ref is null or char_length(v_ref) < 4 then
    raise exception 'a valid external transfer reference is required' using errcode = 'check_violation';
  end if;

  select * into v_row from public.payment_orders where id = p_order_id for update;
  if v_row.id is null then
    raise exception 'payment order not found' using errcode = 'no_data_found';
  end if;
  if v_row.channel not like 'web_%' then
    raise exception 'only web checkout orders can be manually approved' using errcode = 'check_violation';
  end if;
  if v_row.receipt_url is null or btrim(v_row.receipt_url) = '' then
    raise exception 'a transfer receipt upload is required before approval' using errcode = 'check_violation';
  end if;
  if v_row.status not in ('pending', 'awaiting_receipt', 'verified') then
    raise exception 'only open payment orders can be approved' using errcode = 'check_violation';
  end if;

  update public.payment_orders
     set status = 'completed',
         external_transaction_id = v_ref,
         metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
           'reviewed_by', (select auth.uid()),
           'reviewed_at', now(),
           'reviewer_notes', nullif(btrim(p_notes), '')
         ),
         updated_at = now()
   where id = p_order_id
   returning * into v_row;

  perform public._fulfill_payment_order(v_row);
  return v_row;
end;
$$;

-- Admin: reject a Web Checkout order with a mandatory player-visible reason.
create or replace function public.reject_web_payment_order(
  p_order_id uuid,
  p_reason text
)
returns public.payment_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.payment_orders;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 5 and 300 then
    raise exception 'a rejection reason (5-300 characters) is required' using errcode = 'check_violation';
  end if;

  update public.payment_orders
     set status = 'rejected',
         metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
           'reviewed_by', (select auth.uid()),
           'reviewed_at', now(),
           'rejection_reason', btrim(p_reason)
         ),
         updated_at = now()
   where id = p_order_id
     and status in ('pending', 'awaiting_receipt')
   returning * into v_row;

  if v_row.id is null then
    raise exception 'only open payment orders can be rejected' using errcode = 'check_violation';
  end if;
  return v_row;
end;
$$;

-- Edge Function (service_role only): idempotent Google Play Billing fulfillment.
create or replace function public.complete_google_play_order(
  p_user_id uuid,
  p_product_type text,
  p_product_ref_id text,
  p_amount_egp numeric,
  p_external_transaction_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns public.payment_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing public.payment_orders;
  v_row public.payment_orders;
begin
  select * into v_existing
    from public.payment_orders
   where external_transaction_id = p_external_transaction_id;

  if v_existing.id is not null then
    return v_existing;
  end if;

  insert into public.payment_orders (
    user_id, channel, product_type, product_ref_id,
    amount_egp, currency, status, external_transaction_id, metadata
  ) values (
    p_user_id, 'google_play_billing', p_product_type, p_product_ref_id,
    p_amount_egp, 'EGP', 'completed', p_external_transaction_id, coalesce(p_metadata, '{}'::jsonb)
  )
  returning * into v_row;

  perform public._fulfill_payment_order(v_row);
  return v_row;
end;
$$;

revoke all on function public.approve_web_payment_order(uuid, text, text) from public, anon;
grant execute on function public.approve_web_payment_order(uuid, text, text) to authenticated;

revoke all on function public.reject_web_payment_order(uuid, text) from public, anon;
grant execute on function public.reject_web_payment_order(uuid, text) to authenticated;

revoke all on function public.complete_google_play_order(uuid, text, text, numeric, text, jsonb) from public, anon, authenticated;

-- Grant to service_role only when running on Supabase (local PGlite test harness has no service_role).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.complete_google_play_order(uuid, text, text, numeric, text, jsonb) to service_role;
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- 3. Expo Push Notification Tokens (`user_push_tokens`)
-- -------------------------------------------------------------------------------------
create table if not exists public.user_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null check (char_length(expo_push_token) between 16 and 255),
  platform text not null check (platform in ('android', 'ios', 'web')),
  device_name text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, expo_push_token)
);

create index if not exists idx_user_push_tokens_active
  on public.user_push_tokens (user_id) where enabled = true;

alter table public.user_push_tokens enable row level security;

drop policy if exists "user_push_tokens: owner read" on public.user_push_tokens;
create policy "user_push_tokens: owner read" on public.user_push_tokens
  for select to authenticated using (auth.uid() = user_id or public.is_admin());

drop policy if exists "user_push_tokens: owner insert" on public.user_push_tokens;
create policy "user_push_tokens: owner insert" on public.user_push_tokens
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "user_push_tokens: owner update" on public.user_push_tokens;
create policy "user_push_tokens: owner update" on public.user_push_tokens
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "user_push_tokens: owner delete" on public.user_push_tokens;
create policy "user_push_tokens: owner delete" on public.user_push_tokens
  for delete to authenticated using (auth.uid() = user_id);

drop trigger if exists user_push_tokens_set_updated_at on public.user_push_tokens;
create trigger user_push_tokens_set_updated_at
  before update on public.user_push_tokens
  for each row execute function public.set_updated_at();
