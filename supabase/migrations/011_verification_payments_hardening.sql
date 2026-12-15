-- =====================================================================================
-- MOBA PRO — Migration 011: harden seasonal verification & payment orders (from 009)
--
-- Fixes:
--   * approve_player_verification (009) was SECURITY DEFINER without an admin check, took the
--     "admin" id as a parameter and was executable by everyone (default PUBLIC grant), so any
--     player could approve their own 90-day verification. It is replaced by an admin-only RPC
--     that uses auth.uid().
--   * Players could insert verifications / orders with server-owned columns filled in
--     (expires_at, reviewer, external_transaction_id …). A guard trigger now forces them.
--   * Admins had no read policy on these tables, so a review queue could not work.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Seasonal verification
-- -------------------------------------------------------------------------------------
drop function if exists public.approve_player_verification(uuid, uuid, text);

-- One request in review per player.
create unique index if not exists player_verifications_one_pending_idx
  on public.player_verifications (user_id) where status = 'pending';
create index if not exists player_verifications_mlbb_idx
  on public.player_verifications (mlbb_player_id, mlbb_server_id) where status = 'approved';

alter table public.player_verifications
  add constraint player_verifications_ids_format
  check (mlbb_player_id ~ '^[0-9]{4,20}$' and mlbb_server_id ~ '^[0-9]{2,10}$') not valid;
alter table public.player_verifications
  add constraint player_verifications_review_fields
  check (status not in ('approved', 'rejected') or (reviewed_by is not null and reviewed_at is not null)) not valid;

-- Player-submitted rows start clean: server-owned fields are always reset.
create or replace function public.player_verifications_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.status := 'pending';
  new.reviewer_notes := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.verified_at := null;
  new.expires_at := null;
  -- The screenshot must be the player's own upload in the private bucket (<uid>/<file>).
  if new.screenshot_url !~ ('^' || new.user_id::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'screenshot must be uploaded to verification-screenshots/<your id>/' using errcode = 'check_violation';
  end if;
  if cardinality(new.preferred_roles) > 3 or cardinality(new.favorite_hero_ids) > 5 then
    raise exception 'pick up to 3 roles and 5 main heroes' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger player_verifications_guard_trg before insert on public.player_verifications
  for each row execute function public.player_verifications_guard();

create policy "player_verifications: admins read" on public.player_verifications for select to authenticated
  using (public.is_admin());

-- Admin: approve a pending request for exactly 90 days (actor = the signed-in admin).
create or replace function public.approve_player_verification(p_verification_id uuid, p_notes text default null)
returns public.player_verifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := (select auth.uid());
  v_row public.player_verifications;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_row from public.player_verifications where id = p_verification_id for update;
  if v_row.id is null then
    raise exception 'verification request not found' using errcode = 'no_data_found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'only pending requests can be approved' using errcode = 'check_violation';
  end if;
  -- One MLBB account can back only one MOBA PRO profile at a time.
  if exists (
    select 1 from public.player_verifications o
    where o.user_id <> v_row.user_id and o.status = 'approved' and o.expires_at > now()
      and o.mlbb_player_id = v_row.mlbb_player_id and o.mlbb_server_id = v_row.mlbb_server_id
  ) then
    raise exception 'this MLBB account is already verified by another player' using errcode = 'unique_violation';
  end if;
  update public.player_verifications
    set status = 'expired', updated_at = now()
    where user_id = v_row.user_id and status = 'approved';
  update public.player_verifications
    set status = 'approved', reviewed_by = v_admin, reviewed_at = now(), verified_at = now(),
        expires_at = now() + interval '90 days', reviewer_notes = nullif(btrim(p_notes), ''), updated_at = now()
    where id = p_verification_id
    returning * into v_row;
  perform public.bump_mission_progress(v_row.user_id, 'verify_profile');
  return v_row;
end;
$$;

-- Admin: reject with a reason the player can read.
create or replace function public.reject_player_verification(p_verification_id uuid, p_reason text)
returns public.player_verifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.player_verifications;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 5 and 300 then
    raise exception 'a rejection reason (5-300 characters) is required' using errcode = 'check_violation';
  end if;
  update public.player_verifications
    set status = 'rejected', reviewed_by = (select auth.uid()), reviewed_at = now(),
        reviewer_notes = btrim(p_reason), updated_at = now()
    where id = p_verification_id and status = 'pending'
    returning * into v_row;
  if v_row.id is null then
    raise exception 'only pending requests can be rejected' using errcode = 'check_violation';
  end if;
  return v_row;
end;
$$;

-- Scheduled job / admin: flip approvals whose 90 days are over to expired.
create or replace function public.expire_player_verifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  update public.player_verifications set status = 'expired', updated_at = now()
    where status = 'approved' and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Payment orders
-- -------------------------------------------------------------------------------------
create index if not exists idx_payment_orders_review on public.payment_orders (status, created_at) where status in ('pending', 'awaiting_receipt');

-- Player-created orders: status and provider ids are server-owned; receipts are own uploads.
create or replace function public.payment_orders_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  new.status := case when new.channel = 'google_play_billing' then 'pending' else 'awaiting_receipt' end;
  new.external_transaction_id := null;
  if new.receipt_url is not null and new.receipt_url !~ ('^' || new.user_id::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'receipt must be uploaded to payment-receipts/<your id>/' using errcode = 'check_violation';
  end if;
  if pg_column_size(new.metadata) > 2048 then
    raise exception 'metadata too large' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.payment_orders where user_id = new.user_id and status in ('pending', 'awaiting_receipt')) >= 5 then
    raise exception 'too many open orders (5)' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger payment_orders_guard_trg before insert on public.payment_orders
  for each row execute function public.payment_orders_guard();

create policy "payment_orders: admins read" on public.payment_orders for select to authenticated
  using (public.is_admin());

-- -------------------------------------------------------------------------------------
-- Remote media registry: admins manage (009 only had public read)
-- -------------------------------------------------------------------------------------
create policy "remote_media_assets: admin insert" on public.remote_media_assets for insert to authenticated with check (public.is_admin());
create policy "remote_media_assets: admin update" on public.remote_media_assets for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "remote_media_assets: admin delete" on public.remote_media_assets for delete to authenticated using (public.is_admin());

-- -------------------------------------------------------------------------------------
-- updated_at + audit
-- -------------------------------------------------------------------------------------
create trigger player_verifications_set_updated_at before update on public.player_verifications
  for each row execute function public.set_updated_at();
create trigger payment_orders_set_updated_at before update on public.payment_orders
  for each row execute function public.set_updated_at();
create trigger audit_player_verifications after insert or update or delete on public.player_verifications
  for each row execute function public.audit_row_change('id');
create trigger audit_payment_orders after insert or update or delete on public.payment_orders
  for each row execute function public.audit_row_change('id');

-- -------------------------------------------------------------------------------------
-- Privileges
-- -------------------------------------------------------------------------------------
revoke update, delete on public.player_verifications, public.payment_orders from anon, authenticated;
revoke all on function public.player_verifications_guard() from public, anon, authenticated;
revoke all on function public.payment_orders_guard() from public, anon, authenticated;
revoke all on function public.approve_player_verification(uuid, text) from public, anon;
grant execute on function public.approve_player_verification(uuid, text) to authenticated;
revoke all on function public.reject_player_verification(uuid, text) from public, anon;
grant execute on function public.reject_player_verification(uuid, text) to authenticated;
revoke all on function public.expire_player_verifications() from public, anon;
grant execute on function public.expire_player_verifications() to authenticated;
