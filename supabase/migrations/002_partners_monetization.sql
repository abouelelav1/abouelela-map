-- =====================================================================================
-- ABOUELELA MAP — 002: partner stores, offers, sponsored placements, click tracking,
-- cosmetics (profile flex), wallets and wallet transactions.
--
-- Security model
--  * Partner content (partners / offers / placements / cosmetic catalogue) is public-read
--    while active and not soft-deleted; only admins write it (audited).
--  * Offer clicks are written ONLY through `record_offer_click()` (security definer):
--    it validates the offer, stamps the caller and de-duplicates rapid repeats. Clients
--    cannot insert, read or forge click rows directly.
--  * Wallets, wallet transactions and owned cosmetics are never writable by clients.
--    They change only inside security-definer functions that check balances and prices
--    on the server (`purchase_cosmetic_with_coins`, `grant_cosmetic`, `credit_wallet`).
--    Players may only read their own rows and equip / unequip items they own.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Enums
-- -------------------------------------------------------------------------------------
create type public.partner_kind as enum ('store', 'gaming_cafe', 'brand', 'tournament_organizer', 'telecom');
create type public.offer_category as enum ('diamonds', 'gaming_gear', 'mobile_accessories', 'internet_bundle', 'cafe_time', 'tournament_entry', 'other');
create type public.discount_type as enum ('percent', 'fixed_egp', 'bundle', 'gift');
create type public.placement_slot as enum ('home_banner', 'home_carousel', 'hero_detail', 'items_guide', 'stores_featured');
create type public.click_source as enum ('stores_list', 'offer_detail', 'home_banner', 'home_carousel', 'hero_detail', 'items_guide', 'stores_featured', 'deep_link');
create type public.cosmetic_type as enum ('avatar_border', 'profile_theme', 'banner', 'title', 'badge');
create type public.cosmetic_rarity as enum ('rare', 'epic', 'legendary', 'mythic');
create type public.cosmetic_source as enum ('coins_purchase', 'store_purchase', 'grant', 'reward');
create type public.wallet_txn_kind as enum ('cosmetic_purchase', 'reward', 'store_credit', 'admin_adjustment', 'refund');

-- -------------------------------------------------------------------------------------
-- Partners
-- -------------------------------------------------------------------------------------
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (public.is_slug(slug)),
  kind public.partner_kind not null default 'store',
  name jsonb not null check (public.is_localized(name)),
  tagline jsonb check (tagline is null or public.has_any_locale(tagline)),
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  cover_url text check (cover_url is null or cover_url ~ '^https://'),
  website_url text check (website_url is null or website_url ~ '^https://'),
  whatsapp_e164 text check (whatsapp_e164 is null or whatsapp_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  governorate text,
  city text,
  country_code char(2) not null default 'EG' check (country_code ~ '^[A-Z]{2}$'),
  is_verified boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index partners_active_idx on public.partners (sort_order) where is_active and deleted_at is null;
create index partners_location_idx on public.partners (country_code, governorate) where deleted_at is null;

-- -------------------------------------------------------------------------------------
-- Partner offers
-- -------------------------------------------------------------------------------------
create table public.partner_offers (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  title jsonb not null check (public.is_localized(title)),
  description jsonb not null check (public.is_localized(description)),
  terms jsonb check (terms is null or public.has_any_locale(terms)),
  category public.offer_category not null,
  discount_type public.discount_type not null,
  discount_value numeric(10, 2) check (discount_value is null or discount_value > 0),
  price_egp numeric(10, 2) check (price_egp is null or price_egp >= 0),
  original_price_egp numeric(10, 2) check (original_price_egp is null or original_price_egp >= 0),
  promo_code text check (promo_code is null or promo_code ~ '^[A-Z0-9_-]{3,24}$'),
  redeem_url text check (redeem_url is null or redeem_url ~ '^https://'),
  image_url text check (image_url is null or image_url ~ '^https://'),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ends_at is null or ends_at > starts_at),
  check (discount_type <> 'percent' or (discount_value is not null and discount_value <= 100)),
  check (original_price_egp is null or price_egp is null or original_price_egp >= price_egp)
);

create index partner_offers_partner_idx on public.partner_offers (partner_id);
create index partner_offers_live_idx on public.partner_offers (category, sort_order)
  where is_active and deleted_at is null;
create index partner_offers_window_idx on public.partner_offers (starts_at, ends_at) where deleted_at is null;

-- -------------------------------------------------------------------------------------
-- Sponsored placements (which offer/partner appears in which slot, when, in which order)
-- -------------------------------------------------------------------------------------
create table public.sponsored_placements (
  id uuid primary key default gen_random_uuid(),
  slot public.placement_slot not null,
  partner_id uuid not null references public.partners (id) on delete cascade,
  offer_id uuid references public.partner_offers (id) on delete cascade,
  -- Optional targeting (e.g. a gear offer on marksman hero pages).
  hero_id text references public.heroes (id) on delete cascade on update cascade,
  headline jsonb check (headline is null or public.has_any_locale(headline)),
  priority integer not null default 100 check (priority between 0 and 1000),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ends_at is null or ends_at > starts_at)
);

create index sponsored_placements_slot_idx on public.sponsored_placements (slot, priority desc)
  where is_active and deleted_at is null;
create index sponsored_placements_offer_idx on public.sponsored_placements (offer_id);
create index sponsored_placements_partner_idx on public.sponsored_placements (partner_id);

-- -------------------------------------------------------------------------------------
-- Offer clicks (append-only analytics; written only by record_offer_click)
-- -------------------------------------------------------------------------------------
create table public.offer_clicks (
  id bigint generated always as identity primary key,
  offer_id uuid not null references public.partner_offers (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  placement_id uuid references public.sponsored_placements (id) on delete set null,
  user_id uuid references public.profiles (id) on delete set null,
  -- Random per-install id so guests can be de-duplicated without identifying them.
  device_id text check (device_id is null or device_id ~ '^[A-Za-z0-9-]{8,64}$'),
  source public.click_source not null,
  locale public.app_locale,
  created_at timestamptz not null default now()
);

create index offer_clicks_offer_idx on public.offer_clicks (offer_id, created_at desc);
create index offer_clicks_partner_idx on public.offer_clicks (partner_id, created_at desc);
create index offer_clicks_dedupe_idx on public.offer_clicks (offer_id, device_id, created_at desc);

-- -------------------------------------------------------------------------------------
-- Cosmetics catalogue
-- -------------------------------------------------------------------------------------
create table public.cosmetic_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (public.is_slug(slug)),
  type public.cosmetic_type not null,
  name_ar text not null check (length(trim(name_ar)) between 2 and 48),
  name_en text not null check (length(trim(name_en)) between 2 and 48),
  rarity public.cosmetic_rarity not null,
  price_coins integer check (price_coins is null or price_coins > 0),
  price_egp numeric(10, 2) check (price_egp is null or price_egp > 0),
  -- Rendering recipe for the client (gradient stops, glow colour, animation flags…).
  preview_config_json jsonb not null default '{}'::jsonb check (jsonb_typeof(preview_config_json) = 'object'),
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index cosmetic_items_shop_idx on public.cosmetic_items (type, sort_order) where is_active and deleted_at is null;

-- -------------------------------------------------------------------------------------
-- Owned cosmetics
-- -------------------------------------------------------------------------------------
create table public.user_cosmetics (
  user_id uuid not null references public.profiles (id) on delete cascade,
  cosmetic_id uuid not null references public.cosmetic_items (id) on delete restrict,
  -- Denormalised from cosmetic_items (set by trigger) so "one equipped per type" is a plain index.
  cosmetic_type public.cosmetic_type not null,
  source public.cosmetic_source not null,
  acquired_at timestamptz not null default now(),
  is_equipped boolean not null default false,
  primary key (user_id, cosmetic_id)
);

create unique index user_cosmetics_one_equipped_per_type
  on public.user_cosmetics (user_id, cosmetic_type) where is_equipped;
create index user_cosmetics_cosmetic_idx on public.user_cosmetics (cosmetic_id);

create or replace function public.user_cosmetics_fill_type()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select ci.type into new.cosmetic_type from public.cosmetic_items ci where ci.id = new.cosmetic_id;
  if new.cosmetic_type is null then
    raise exception 'unknown cosmetic %', new.cosmetic_id using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger user_cosmetics_fill_type before insert or update of cosmetic_id on public.user_cosmetics
  for each row execute function public.user_cosmetics_fill_type();

-- -------------------------------------------------------------------------------------
-- Wallets & transactions
-- -------------------------------------------------------------------------------------
create table public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  coins_balance integer not null default 0 check (coins_balance >= 0),
  xp_balance integer not null default 0 check (xp_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wallet_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.wallet_txn_kind not null,
  coins_delta integer not null default 0,
  xp_delta integer not null default 0,
  coins_balance_after integer not null check (coins_balance_after >= 0),
  xp_balance_after integer not null check (xp_balance_after >= 0),
  cosmetic_id uuid references public.cosmetic_items (id) on delete set null,
  -- External receipt id (Google Play / RevenueCat) for store credits; unique to stop replays.
  external_ref text unique,
  note text check (note is null or length(note) <= 200),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (coins_delta <> 0 or xp_delta <> 0)
);

create index wallet_transactions_user_idx on public.wallet_transactions (user_id, created_at desc);

-- Every new profile gets an empty wallet.
create or replace function public.create_wallet_for_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.wallets (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger profiles_create_wallet after insert on public.profiles
  for each row execute function public.create_wallet_for_profile();

-- Backfill wallets for profiles that existed before this migration.
insert into public.wallets (user_id) select p.id from public.profiles p on conflict (user_id) do nothing;

-- -------------------------------------------------------------------------------------
-- updated_at + audit
-- -------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['partners', 'partner_offers', 'sponsored_placements', 'cosmetic_items', 'wallets'] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t
    );
  end loop;
  foreach t in array array['partners', 'partner_offers', 'sponsored_placements', 'cosmetic_items'] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row_change(''id'')',
      'audit_' || t, t
    );
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Row Level Security
-- -------------------------------------------------------------------------------------
alter table public.partners enable row level security;
alter table public.partner_offers enable row level security;
alter table public.sponsored_placements enable row level security;
alter table public.offer_clicks enable row level security;
alter table public.cosmetic_items enable row level security;
alter table public.user_cosmetics enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;

-- Partner content: public read while live, admin full access.
create policy "partners: public read active"
  on public.partners for select to anon, authenticated
  using ((is_active and deleted_at is null) or public.is_admin());
create policy "partners: admin write"
  on public.partners for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "partner_offers: public read live"
  on public.partner_offers for select to anon, authenticated
  using (
    (
      is_active and deleted_at is null
      and starts_at <= now() and (ends_at is null or ends_at > now())
      and exists (select 1 from public.partners p where p.id = partner_id and p.is_active and p.deleted_at is null)
    )
    or public.is_admin()
  );
create policy "partner_offers: admin write"
  on public.partner_offers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "sponsored_placements: public read live"
  on public.sponsored_placements for select to anon, authenticated
  using (
    (is_active and deleted_at is null and starts_at <= now() and (ends_at is null or ends_at > now()))
    or public.is_admin()
  );
create policy "sponsored_placements: admin write"
  on public.sponsored_placements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Clicks: no client insert/update/delete policy at all (RPC only); admins may read for reports.
create policy "offer_clicks: admin read"
  on public.offer_clicks for select to authenticated
  using (public.is_admin());

create policy "cosmetic_items: public read active"
  on public.cosmetic_items for select to anon, authenticated
  using ((is_active and deleted_at is null) or public.is_admin());
create policy "cosmetic_items: admin write"
  on public.cosmetic_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Owned cosmetics / wallets / transactions: owner read only. Writes go through functions.
create policy "user_cosmetics: owner read"
  on public.user_cosmetics for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "wallets: owner read"
  on public.wallets for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "wallet_transactions: owner read"
  on public.wallet_transactions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- Defence in depth on top of RLS: clients get no write privileges on money-like tables.
revoke insert, update, delete on public.offer_clicks, public.user_cosmetics, public.wallets, public.wallet_transactions
  from anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Public equipped cosmetics (to render other players' frames/titles) — no balances exposed.
-- -------------------------------------------------------------------------------------
create view public.public_equipped_cosmetics
with (security_invoker = false) as
  select uc.user_id, uc.cosmetic_type, ci.slug, ci.rarity, ci.name_ar, ci.name_en, ci.preview_config_json
  from public.user_cosmetics uc
  join public.cosmetic_items ci on ci.id = uc.cosmetic_id
  where uc.is_equipped and ci.deleted_at is null;

grant select on public.public_equipped_cosmetics to anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Server-side functions
-- -------------------------------------------------------------------------------------

-- Records a click on a live offer. Repeats from the same device within 10 seconds are ignored.
-- Returns the click id, or null when de-duplicated.
create or replace function public.record_offer_click(
  p_offer_id uuid,
  p_source public.click_source,
  p_placement_id uuid default null,
  p_device_id text default null,
  p_locale public.app_locale default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner uuid;
  v_id bigint;
begin
  select o.partner_id into v_partner
  from public.partner_offers o
  join public.partners p on p.id = o.partner_id
  where o.id = p_offer_id
    and o.is_active and o.deleted_at is null
    and o.starts_at <= now() and (o.ends_at is null or o.ends_at > now())
    and p.is_active and p.deleted_at is null;

  if v_partner is null then
    raise exception 'offer % is not available', p_offer_id using errcode = 'no_data_found';
  end if;

  if p_placement_id is not null and not exists (
    select 1 from public.sponsored_placements sp
    where sp.id = p_placement_id and sp.partner_id = v_partner
  ) then
    raise exception 'placement % does not belong to this offer''s partner', p_placement_id using errcode = 'check_violation';
  end if;

  if p_device_id is not null and exists (
    select 1 from public.offer_clicks c
    where c.offer_id = p_offer_id and c.device_id = p_device_id and c.created_at > now() - interval '10 seconds'
  ) then
    return null;
  end if;

  insert into public.offer_clicks (offer_id, partner_id, placement_id, user_id, device_id, source, locale)
  values (p_offer_id, v_partner, p_placement_id, (select auth.uid()), p_device_id, p_source, p_locale)
  returning id into v_id;
  return v_id;
end;
$$;

-- Internal: applies a wallet delta and writes the matching transaction row atomically.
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
  insert into public.wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into w from public.wallets where user_id = p_user_id for update;

  if w.coins_balance + p_coins < 0 then
    raise exception 'insufficient coins' using errcode = 'check_violation';
  end if;
  if w.xp_balance + p_xp < 0 then
    raise exception 'insufficient xp' using errcode = 'check_violation';
  end if;

  update public.wallets
    set coins_balance = coins_balance + p_coins, xp_balance = xp_balance + p_xp
    where user_id = p_user_id
    returning * into w;

  insert into public.wallet_transactions
    (user_id, kind, coins_delta, xp_delta, coins_balance_after, xp_balance_after, cosmetic_id, external_ref, note, created_by)
  values
    (p_user_id, p_kind, p_coins, p_xp, w.coins_balance, w.xp_balance, p_cosmetic_id, p_external_ref, p_note, (select auth.uid()))
  returning * into txn;
  return txn;
end;
$$;

-- Player buys a cosmetic with coins. Price and ownership are checked here, never on the client.
create or replace function public.purchase_cosmetic_with_coins(p_cosmetic_id uuid)
returns public.user_cosmetics
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  item public.cosmetic_items;
  owned public.user_cosmetics;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;

  select * into item from public.cosmetic_items
  where id = p_cosmetic_id and is_active and deleted_at is null;
  if item.id is null then
    raise exception 'cosmetic % is not available', p_cosmetic_id using errcode = 'no_data_found';
  end if;
  if item.price_coins is null then
    raise exception 'cosmetic % cannot be bought with coins', p_cosmetic_id using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.user_cosmetics where user_id = v_user and cosmetic_id = item.id) then
    raise exception 'already owned' using errcode = 'unique_violation';
  end if;

  perform public.apply_wallet_delta(v_user, 'cosmetic_purchase', -item.price_coins, 0, item.id, null, item.slug);

  insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source)
  values (v_user, item.id, item.type, 'coins_purchase')
  returning * into owned;
  return owned;
end;
$$;

-- Equip an owned cosmetic; any other equipped item of the same type is unequipped.
create or replace function public.equip_cosmetic(p_cosmetic_id uuid)
returns public.user_cosmetics
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  owned public.user_cosmetics;
begin
  select * into owned from public.user_cosmetics where user_id = v_user and cosmetic_id = p_cosmetic_id;
  if owned.user_id is null then
    raise exception 'cosmetic not owned' using errcode = 'insufficient_privilege';
  end if;
  update public.user_cosmetics set is_equipped = false
    where user_id = v_user and cosmetic_type = owned.cosmetic_type and is_equipped and cosmetic_id <> p_cosmetic_id;
  update public.user_cosmetics set is_equipped = true
    where user_id = v_user and cosmetic_id = p_cosmetic_id
    returning * into owned;
  return owned;
end;
$$;

create or replace function public.unequip_cosmetic(p_cosmetic_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.user_cosmetics set is_equipped = false
  where user_id = (select auth.uid()) and cosmetic_id = p_cosmetic_id;
$$;

-- Admin / backend: grant a cosmetic (rewards, events, verified store purchases).
create or replace function public.grant_cosmetic(p_user_id uuid, p_cosmetic_id uuid, p_source public.cosmetic_source default 'grant')
returns public.user_cosmetics
language plpgsql
security definer
set search_path = ''
as $$
declare
  owned public.user_cosmetics;
begin
  if not public.is_super_admin() and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source)
  values (p_user_id, p_cosmetic_id, 'badge', p_source) -- type is overwritten by the fill trigger
  on conflict (user_id, cosmetic_id) do update set source = excluded.source
  returning * into owned;
  return owned;
end;
$$;

-- Admin / backend: credit or debit coins/xp (rewards, verified store top-ups, corrections).
create or replace function public.credit_wallet(
  p_user_id uuid,
  p_kind public.wallet_txn_kind,
  p_coins integer,
  p_xp integer default 0,
  p_external_ref text default null,
  p_note text default null
)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_kind = 'cosmetic_purchase' then
    raise exception 'use purchase_cosmetic_with_coins' using errcode = 'check_violation';
  end if;
  return public.apply_wallet_delta(p_user_id, p_kind, p_coins, p_xp, null, p_external_ref, p_note);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Function privileges
-- -------------------------------------------------------------------------------------
revoke all on function public.user_cosmetics_fill_type() from public, anon, authenticated;
revoke all on function public.create_wallet_for_profile() from public, anon, authenticated;
revoke all on function public.apply_wallet_delta(uuid, public.wallet_txn_kind, integer, integer, uuid, text, text) from public, anon, authenticated;
revoke all on function public.record_offer_click(uuid, public.click_source, uuid, text, public.app_locale) from public;
revoke all on function public.purchase_cosmetic_with_coins(uuid) from public, anon;
revoke all on function public.equip_cosmetic(uuid) from public, anon;
revoke all on function public.unequip_cosmetic(uuid) from public, anon;
revoke all on function public.grant_cosmetic(uuid, uuid, public.cosmetic_source) from public, anon;
revoke all on function public.credit_wallet(uuid, public.wallet_txn_kind, integer, integer, text, text) from public, anon;

grant execute on function public.record_offer_click(uuid, public.click_source, uuid, text, public.app_locale) to anon, authenticated;
grant execute on function public.purchase_cosmetic_with_coins(uuid) to authenticated;
grant execute on function public.equip_cosmetic(uuid) to authenticated;
grant execute on function public.unequip_cosmetic(uuid) to authenticated;
grant execute on function public.grant_cosmetic(uuid, uuid, public.cosmetic_source) to authenticated;
grant execute on function public.credit_wallet(uuid, public.wallet_txn_kind, integer, integer, text, text) to authenticated;
