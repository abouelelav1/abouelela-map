-- =====================================================================================
-- ABOUELELA MAP — v1 schema
-- Independent MLBB companion (not affiliated with Moonton).
--
-- Conventions
--   * Game knowledge rows use stable text slugs as primary keys (e.g. 'tigreal', 'blade-of-despair')
--     so the bundled offline seed, the admin JSON import and the mobile SQLite share the same IDs.
--   * Bilingual text is stored as jsonb {"en": "...", "ar": "..."} and validated by is_localized().
--   * Every row of game knowledge carries data_source ('editorial' | 'community') and game_version_id.
--   * RLS is enabled on EVERY table. Public (anon) users may only read published game knowledge.
--   * Writes to game knowledge are restricted to admins (admin_roles) and are audited.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Enums
-- -------------------------------------------------------------------------------------
create type public.hero_role as enum ('tank', 'fighter', 'assassin', 'mage', 'marksman', 'support');
create type public.lane as enum ('exp', 'gold', 'mid', 'jungle', 'roam');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.item_category as enum ('attack', 'magic', 'defense', 'movement', 'jungle', 'roam');
create type public.skill_slot as enum ('passive', 's1', 's2', 's3', 'ultimate');
create type public.data_source as enum ('editorial', 'community');
create type public.admin_role as enum ('super_admin', 'content_editor');
create type public.draft_side as enum ('ally', 'enemy');
create type public.draft_action as enum ('pick', 'ban');
create type public.app_locale as enum ('ar', 'en');

-- -------------------------------------------------------------------------------------
-- Generic helpers
-- -------------------------------------------------------------------------------------

-- True when the value is {"en": non-empty, "ar": non-empty}.
create or replace function public.is_localized(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null
    and jsonb_typeof(value) = 'object'
    and coalesce(length(trim(value ->> 'en')), 0) > 0
    and coalesce(length(trim(value ->> 'ar')), 0) > 0;
$$;

-- True when the value has at least one non-empty language (used for user-generated content).
create or replace function public.has_any_locale(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null
    and jsonb_typeof(value) = 'object'
    and (coalesce(length(trim(value ->> 'en')), 0) > 0 or coalesce(length(trim(value ->> 'ar')), 0) > 0);
$$;

-- Slug format shared by all text primary keys.
create or replace function public.is_slug(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(value) <= 64;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Admin roles (needed first: RLS helpers depend on it)
-- -------------------------------------------------------------------------------------
create table public.admin_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.admin_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.admin_roles is 'Users allowed into the admin dashboard. Managed by super_admin only.';

create or replace function public.current_admin_role()
returns public.admin_role
language sql
stable
security definer
set search_path = ''
as $$
  select ar.role from public.admin_roles ar where ar.user_id = (select auth.uid());
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid()));
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_roles ar
    where ar.user_id = (select auth.uid()) and ar.role = 'super_admin'
  );
$$;

-- -------------------------------------------------------------------------------------
-- Audit log (append-only, written by triggers)
-- -------------------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('insert', 'update', 'delete', 'publish', 'import')),
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_table_record_idx on public.audit_logs (table_name, record_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pk_column text := coalesce(tg_argv[0], 'id');
  old_rec jsonb;
  new_rec jsonb;
begin
  -- Large snapshot payloads are not duplicated into the audit trail.
  if tg_op in ('UPDATE', 'DELETE') then old_rec := to_jsonb(old) - 'payload'; end if;
  if tg_op in ('INSERT', 'UPDATE') then new_rec := to_jsonb(new) - 'payload'; end if;
  insert into public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data)
  values (
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    coalesce(new_rec, old_rec) ->> pk_column,
    old_rec,
    new_rec
  );
  return coalesce(new, old);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Game versions & offline data versions
-- -------------------------------------------------------------------------------------
create table public.game_versions (
  id text primary key check (id ~ '^[0-9]+(\.[0-9]+){1,3}$'),
  name jsonb not null check (public.is_localized(name)),
  released_at date not null,
  is_current boolean not null default false,
  notes jsonb check (notes is null or public.is_localized(notes)),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.game_versions is 'MLBB patches. Every piece of game knowledge references the patch it was written for.';
create unique index game_versions_single_current_idx on public.game_versions (is_current) where is_current;

-- Snapshots consumed by the mobile offline SQLite engine. A new row = a new downloadable dataset.
create table public.data_versions (
  id bigint generated always as identity primary key,
  version integer not null unique check (version > 0),
  game_version_id text not null references public.game_versions (id) on update cascade,
  schema_version integer not null default 1 check (schema_version > 0),
  payload jsonb not null,
  checksum text not null,
  changelog jsonb check (changelog is null or public.has_any_locale(changelog)),
  is_published boolean not null default false,
  published_at timestamptz,
  published_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (not is_published or published_at is not null)
);

comment on table public.data_versions is 'Versioned JSON snapshots of game knowledge for offline sync on mobile.';
create index data_versions_published_idx on public.data_versions (version desc) where is_published;

-- -------------------------------------------------------------------------------------
-- Player profiles & game accounts
-- -------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Player' check (length(trim(display_name)) between 2 and 32),
  country_code char(2) not null default 'EG' check (country_code ~ '^[A-Z]{2}$'),
  preferred_locale public.app_locale not null default 'ar',
  avatar_url text,
  favorite_roles public.hero_role[] not null default '{}',
  favorite_hero_ids text[] not null default '{}' check (cardinality(favorite_hero_ids) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create a profile for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_name text := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');
  requested_locale text := new.raw_user_meta_data ->> 'preferred_locale';
begin
  insert into public.profiles (id, display_name, preferred_locale)
  values (
    new.id,
    coalesce(left(requested_name, 32), 'Player'),
    case when requested_locale in ('ar', 'en') then requested_locale::public.app_locale else 'ar' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Optional MLBB account link. ALWAYS self-reported / unverified unless an admin verifies it.
create table public.game_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  mlbb_user_id text not null check (mlbb_user_id ~ '^[0-9]{5,12}$'),
  server_id text not null check (server_id ~ '^[0-9]{3,6}$'),
  in_game_name text check (in_game_name is null or length(in_game_name) <= 32),
  is_primary boolean not null default false,
  is_verified boolean not null default false,
  verification_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, mlbb_user_id, server_id)
);

comment on column public.game_accounts.is_verified is 'Only admins can set this. Shown to users as "self-reported / unverified" when false.';
create index game_accounts_user_idx on public.game_accounts (user_id);
create unique index game_accounts_single_primary_idx on public.game_accounts (user_id) where is_primary;

-- Players cannot self-verify.
create or replace function public.protect_game_account_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_verified := false;
      new.verification_note := null;
    elsif new.is_verified is distinct from old.is_verified
       or new.verification_note is distinct from old.verification_note then
      raise exception 'Only admins can change verification status' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger game_accounts_protect_verification
  before insert or update on public.game_accounts
  for each row execute function public.protect_game_account_verification();

-- -------------------------------------------------------------------------------------
-- Heroes, skills, counters
-- -------------------------------------------------------------------------------------
create table public.heroes (
  id text primary key check (public.is_slug(id)),
  name jsonb not null check (public.is_localized(name)),
  title jsonb not null check (public.is_localized(title)),
  roles public.hero_role[] not null check (cardinality(roles) between 1 and 2),
  lanes public.lane[] not null check (cardinality(lanes) between 1 and 3),
  difficulty public.difficulty not null,
  specialties text[] not null default '{}',
  overview jsonb not null check (public.is_localized(overview)),
  -- Ratings 0-100: {"durability":..,"offense":..,"control":..,"mobility":..,"support":..}
  ratings jsonb not null default '{}'::jsonb check (jsonb_typeof(ratings) = 'object'),
  -- Level-1 base stats: {"hp":..,"mana":..,"physical_attack":..,"armor":..,"magic_resist":..,"movement_speed":..}
  base_stats jsonb not null default '{}'::jsonb check (jsonb_typeof(base_stats) = 'object'),
  -- {"early":{"en","ar"},"mid":{..},"late":{..}}
  phase_tips jsonb not null check (
    public.is_localized(phase_tips -> 'early')
    and public.is_localized(phase_tips -> 'mid')
    and public.is_localized(phase_tips -> 'late')
  ),
  -- [{"sequence":["s2","s1","ultimate"],"description":{"en","ar"}}]
  combos jsonb not null default '[]'::jsonb check (jsonb_typeof(combos) = 'array'),
  recommended_emblem_ids text[] not null default '{}',
  recommended_spell_ids text[] not null default '{}',
  tier text check (tier in ('S', 'A', 'B', 'C')),
  is_meta boolean not null default false,
  image_url text,
  data_source public.data_source not null default 'editorial',
  game_version_id text not null references public.game_versions (id) on update cascade,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index heroes_roles_idx on public.heroes using gin (roles);
create index heroes_lanes_idx on public.heroes using gin (lanes);
create index heroes_game_version_idx on public.heroes (game_version_id);

create table public.hero_skills (
  id text primary key check (public.is_slug(id)),
  hero_id text not null references public.heroes (id) on delete cascade on update cascade,
  slot public.skill_slot not null,
  name jsonb not null check (public.is_localized(name)),
  description jsonb not null check (public.is_localized(description)),
  cooldown_seconds numeric(5, 1) check (cooldown_seconds is null or cooldown_seconds >= 0),
  mana_cost integer check (mana_cost is null or mana_cost >= 0),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hero_id, slot)
);

create index hero_skills_hero_idx on public.hero_skills (hero_id);

-- "counter_hero_id is effective against hero_id"
create table public.hero_counters (
  id uuid primary key default gen_random_uuid(),
  hero_id text not null references public.heroes (id) on delete cascade on update cascade,
  counter_hero_id text not null references public.heroes (id) on delete cascade on update cascade,
  effectiveness smallint not null check (effectiveness between 0 and 100),
  reason jsonb not null check (public.is_localized(reason)),
  key_skill_ids text[] not null default '{}',
  recommended_item_ids text[] not null default '{}',
  mistakes_to_avoid jsonb check (mistakes_to_avoid is null or public.is_localized(mistakes_to_avoid)),
  data_source public.data_source not null default 'editorial',
  game_version_id text not null references public.game_versions (id) on update cascade,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hero_id, counter_hero_id),
  check (hero_id <> counter_hero_id)
);

create index hero_counters_hero_idx on public.hero_counters (hero_id, effectiveness desc);
create index hero_counters_counter_idx on public.hero_counters (counter_hero_id);

-- -------------------------------------------------------------------------------------
-- Items, emblems, battle spells
-- -------------------------------------------------------------------------------------
create table public.items (
  id text primary key check (public.is_slug(id)),
  name jsonb not null check (public.is_localized(name)),
  category public.item_category not null,
  tier smallint not null default 3 check (tier between 1 and 3),
  price integer not null check (price >= 0),
  -- [{"stat":"physical_attack","value":65,"unit":"flat"|"percent"}]
  stats jsonb not null default '[]'::jsonb check (jsonb_typeof(stats) = 'array'),
  -- {"name":{"en","ar"},"description":{"en","ar"}} or null
  passive jsonb check (
    passive is null
    or (public.is_localized(passive -> 'name') and public.is_localized(passive -> 'description'))
  ),
  when_to_buy jsonb check (when_to_buy is null or public.is_localized(when_to_buy)),
  when_not_to_buy jsonb check (when_not_to_buy is null or public.is_localized(when_not_to_buy)),
  alternative_item_ids text[] not null default '{}',
  image_url text,
  data_source public.data_source not null default 'editorial',
  game_version_id text not null references public.game_versions (id) on update cascade,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index items_category_idx on public.items (category);

create table public.item_components (
  item_id text not null references public.items (id) on delete cascade on update cascade,
  component_item_id text not null references public.items (id) on delete restrict on update cascade,
  quantity smallint not null default 1 check (quantity between 1 and 3),
  primary key (item_id, component_item_id),
  check (item_id <> component_item_id)
);

create index item_components_component_idx on public.item_components (component_item_id);

create table public.emblems (
  id text primary key check (public.is_slug(id)),
  name jsonb not null check (public.is_localized(name)),
  description jsonb not null check (public.is_localized(description)),
  recommended_roles public.hero_role[] not null default '{}',
  -- [{"stat":"adaptive_attack","value":22,"unit":"flat"}]
  attributes jsonb not null default '[]'::jsonb check (jsonb_typeof(attributes) = 'array'),
  -- [{"id":"killing-spree","tier":3,"name":{..},"description":{..}}]
  talents jsonb not null default '[]'::jsonb check (jsonb_typeof(talents) = 'array'),
  data_source public.data_source not null default 'editorial',
  game_version_id text not null references public.game_versions (id) on update cascade,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.battle_spells (
  id text primary key check (public.is_slug(id)),
  name jsonb not null check (public.is_localized(name)),
  description jsonb not null check (public.is_localized(description)),
  cooldown_seconds integer not null check (cooldown_seconds > 0),
  recommended_roles public.hero_role[] not null default '{}',
  recommended_lanes public.lane[] not null default '{}',
  tips jsonb check (tips is null or public.is_localized(tips)),
  data_source public.data_source not null default 'editorial',
  game_version_id text not null references public.game_versions (id) on update cascade,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -------------------------------------------------------------------------------------
-- Builds
-- -------------------------------------------------------------------------------------
create table public.builds (
  id uuid primary key default gen_random_uuid(),
  hero_id text not null references public.heroes (id) on delete cascade on update cascade,
  -- null author = editorial build published by the ABOUELELA MAP team
  author_id uuid references public.profiles (id) on delete cascade,
  title jsonb not null check (public.has_any_locale(title)),
  notes jsonb check (notes is null or public.has_any_locale(notes)),
  lane public.lane,
  emblem_id text references public.emblems (id) on delete set null on update cascade,
  emblem_talent_ids text[] not null default '{}',
  battle_spell_id text references public.battle_spells (id) on delete set null on update cascade,
  is_public boolean not null default false,
  data_source public.data_source not null default 'community',
  game_version_id text not null references public.game_versions (id) on update cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Editorial builds have no author; community builds always have one.
  check ((data_source = 'editorial') = (author_id is null))
);

create index builds_hero_idx on public.builds (hero_id) where is_public;
create index builds_author_idx on public.builds (author_id);

create table public.build_items (
  build_id uuid not null references public.builds (id) on delete cascade,
  slot smallint not null check (slot between 1 and 6),
  item_id text not null references public.items (id) on delete restrict on update cascade,
  primary key (build_id, slot)
);

create index build_items_item_idx on public.build_items (item_id);

-- -------------------------------------------------------------------------------------
-- Drafts
-- -------------------------------------------------------------------------------------
create table public.drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default 'Draft' check (length(trim(name)) between 1 and 60),
  notes text check (notes is null or length(notes) <= 1000),
  game_version_id text references public.game_versions (id) on update cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index drafts_user_idx on public.drafts (user_id, updated_at desc);

create table public.draft_picks (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.drafts (id) on delete cascade,
  side public.draft_side not null,
  action public.draft_action not null,
  hero_id text not null references public.heroes (id) on delete cascade on update cascade,
  order_index smallint not null check (order_index between 0 and 19),
  created_at timestamptz not null default now(),
  unique (draft_id, hero_id),
  unique (draft_id, side, action, order_index)
);

create index draft_picks_draft_idx on public.draft_picks (draft_id);

-- 5 picks and 5 bans per side at most.
create or replace function public.enforce_draft_limits()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (
    select count(*) from public.draft_picks dp
    where dp.draft_id = new.draft_id and dp.side = new.side and dp.action = new.action and dp.id <> new.id
  ) >= 5 then
    raise exception 'A side cannot have more than 5 % entries', new.action using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger draft_picks_limits
  before insert or update on public.draft_picks
  for each row execute function public.enforce_draft_limits();

-- -------------------------------------------------------------------------------------
-- updated_at triggers
-- -------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'game_versions', 'profiles', 'game_accounts', 'heroes', 'hero_skills', 'hero_counters',
    'items', 'emblems', 'battle_spells', 'builds', 'drafts'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t
    );
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Audit triggers on admin-managed content
-- -------------------------------------------------------------------------------------
create trigger audit_game_versions after insert or update or delete on public.game_versions
  for each row execute function public.audit_row_change('id');
create trigger audit_data_versions after insert or update or delete on public.data_versions
  for each row execute function public.audit_row_change('version');
create trigger audit_heroes after insert or update or delete on public.heroes
  for each row execute function public.audit_row_change('id');
create trigger audit_hero_skills after insert or update or delete on public.hero_skills
  for each row execute function public.audit_row_change('id');
create trigger audit_hero_counters after insert or update or delete on public.hero_counters
  for each row execute function public.audit_row_change('id');
create trigger audit_items after insert or update or delete on public.items
  for each row execute function public.audit_row_change('id');
create trigger audit_item_components after insert or update or delete on public.item_components
  for each row execute function public.audit_row_change('item_id');
create trigger audit_emblems after insert or update or delete on public.emblems
  for each row execute function public.audit_row_change('id');
create trigger audit_battle_spells after insert or update or delete on public.battle_spells
  for each row execute function public.audit_row_change('id');
create trigger audit_admin_roles after insert or update or delete on public.admin_roles
  for each row execute function public.audit_row_change('user_id');
-- Only editorial builds are admin content; community builds are not audited.
create trigger audit_editorial_builds_insert after insert on public.builds
  for each row when (new.data_source = 'editorial')
  execute function public.audit_row_change('id');
create trigger audit_editorial_builds_update after update on public.builds
  for each row when (old.data_source = 'editorial' or new.data_source = 'editorial')
  execute function public.audit_row_change('id');
create trigger audit_editorial_builds_delete after delete on public.builds
  for each row when (old.data_source = 'editorial')
  execute function public.audit_row_change('id');

-- =====================================================================================
-- Row Level Security
-- =====================================================================================
alter table public.admin_roles enable row level security;
alter table public.audit_logs enable row level security;
alter table public.game_versions enable row level security;
alter table public.data_versions enable row level security;
alter table public.profiles enable row level security;
alter table public.game_accounts enable row level security;
alter table public.heroes enable row level security;
alter table public.hero_skills enable row level security;
alter table public.hero_counters enable row level security;
alter table public.items enable row level security;
alter table public.item_components enable row level security;
alter table public.emblems enable row level security;
alter table public.battle_spells enable row level security;
alter table public.builds enable row level security;
alter table public.build_items enable row level security;
alter table public.drafts enable row level security;
alter table public.draft_picks enable row level security;

-- ---------- admin_roles ----------
create policy "admin_roles: read own or super admin"
  on public.admin_roles for select to authenticated
  using (user_id = (select auth.uid()) or public.is_super_admin());
create policy "admin_roles: super admin insert"
  on public.admin_roles for insert to authenticated
  with check (public.is_super_admin());
create policy "admin_roles: super admin update"
  on public.admin_roles for update to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy "admin_roles: super admin delete"
  on public.admin_roles for delete to authenticated
  using (public.is_super_admin() and user_id <> (select auth.uid()));

-- ---------- audit_logs (read-only for admins; rows only come from triggers) ----------
create policy "audit_logs: admins read"
  on public.audit_logs for select to authenticated
  using (public.is_admin());

-- ---------- published game knowledge: public read, admin write ----------
do $$
declare
  t text;
begin
  foreach t in array array['game_versions', 'heroes', 'hero_counters', 'items', 'emblems', 'battle_spells', 'data_versions'] loop
    execute format(
      'create policy %I on public.%I for select to anon, authenticated using (is_published or public.is_admin())',
      t || ': public read published', t
    );
  end loop;

  foreach t in array array[
    'game_versions', 'heroes', 'hero_skills', 'hero_counters', 'items', 'item_components',
    'emblems', 'battle_spells', 'data_versions'
  ] loop
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_admin())',
      t || ': admin insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())',
      t || ': admin update', t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_admin())',
      t || ': admin delete', t
    );
  end loop;
end;
$$;

-- Child tables without their own publish flag follow their parent.
create policy "hero_skills: public read when hero published"
  on public.hero_skills for select to anon, authenticated
  using (exists (select 1 from public.heroes h where h.id = hero_id and (h.is_published or public.is_admin())));
create policy "item_components: public read when item published"
  on public.item_components for select to anon, authenticated
  using (exists (select 1 from public.items i where i.id = item_id and (i.is_published or public.is_admin())));

-- ---------- profiles ----------
create policy "profiles: read own or admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy "profiles: insert own"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Public author names for community builds without exposing the rest of the profile.
create or replace view public.public_profiles
with (security_invoker = false)
as
  select p.id, p.display_name, p.country_code
  from public.profiles p
  where exists (select 1 from public.builds b where b.author_id = p.id and b.is_public);

grant select on public.public_profiles to anon, authenticated;

-- ---------- game_accounts ----------
create policy "game_accounts: owner read or admin"
  on public.game_accounts for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "game_accounts: owner insert"
  on public.game_accounts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "game_accounts: owner or admin update"
  on public.game_accounts for update to authenticated
  using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());
create policy "game_accounts: owner delete"
  on public.game_accounts for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- builds ----------
create policy "builds: read public, own or admin"
  on public.builds for select to anon, authenticated
  using (is_public or author_id = (select auth.uid()) or public.is_admin());
create policy "builds: players create own community builds"
  on public.builds for insert to authenticated
  with check (
    (author_id = (select auth.uid()) and data_source = 'community')
    or (public.is_admin() and data_source = 'editorial' and author_id is null)
  );
create policy "builds: owner or admin update"
  on public.builds for update to authenticated
  using (author_id = (select auth.uid()) or public.is_admin())
  with check (
    (author_id = (select auth.uid()) and data_source = 'community')
    or public.is_admin()
  );
create policy "builds: owner or admin delete"
  on public.builds for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

create policy "build_items: read with build"
  on public.build_items for select to anon, authenticated
  using (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.is_public or b.author_id = (select auth.uid()) or public.is_admin())
  ));
create policy "build_items: owner or admin insert"
  on public.build_items for insert to authenticated
  with check (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ));
create policy "build_items: owner or admin update"
  on public.build_items for update to authenticated
  using (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ))
  with check (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ));
create policy "build_items: owner or admin delete"
  on public.build_items for delete to authenticated
  using (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ));

-- ---------- drafts (private to their owner) ----------
create policy "drafts: owner read"
  on public.drafts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "drafts: owner insert"
  on public.drafts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "drafts: owner update"
  on public.drafts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "drafts: owner delete"
  on public.drafts for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "draft_picks: owner read"
  on public.draft_picks for select to authenticated
  using (exists (select 1 from public.drafts d where d.id = draft_id and d.user_id = (select auth.uid())));
create policy "draft_picks: owner insert"
  on public.draft_picks for insert to authenticated
  with check (exists (select 1 from public.drafts d where d.id = draft_id and d.user_id = (select auth.uid())));
create policy "draft_picks: owner update"
  on public.draft_picks for update to authenticated
  using (exists (select 1 from public.drafts d where d.id = draft_id and d.user_id = (select auth.uid())))
  with check (exists (select 1 from public.drafts d where d.id = draft_id and d.user_id = (select auth.uid())));
create policy "draft_picks: owner delete"
  on public.draft_picks for delete to authenticated
  using (exists (select 1 from public.drafts d where d.id = draft_id and d.user_id = (select auth.uid())));

-- -------------------------------------------------------------------------------------
-- Privileges: helper functions are callable, nothing else is granted beyond Supabase defaults.
-- -------------------------------------------------------------------------------------
revoke all on function public.audit_row_change() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.protect_game_account_verification() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.current_admin_role() to authenticated;
revoke insert, update, delete on public.audit_logs from anon, authenticated;
