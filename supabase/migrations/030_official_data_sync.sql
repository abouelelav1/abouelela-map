-- =====================================================================================
-- 030: Official Mobile Legends data sync + hero skins (owner decision 2026-12-20).
--
-- The owner approved reading the public data behind mobilelegends.com (Moonton's web API,
-- api.gms.moontontech.com) despite the rights risk. Everything stored here is labelled
-- source = 'official' with the time it was fetched; in-house editorial guides are never touched.
--
--   official_heroes      roles, lanes, specialities, ability bars, lore, skills, counter/
--                        synergy relations with Moonton's explanations (one row per hero).
--   official_hero_stats  win / pick / ban rate per rank tier and time window, plus the top and
--                        bottom counter / teammate lists with the win-rate delta.
--   official_patches     patch notes: buffs (↑), nerfs (↓) and adjustments (~) per hero.
--   hero_skins           skin catalogue (name, tier, price) with self-hosted images in the
--                        public `hero-skins` bucket (uploaded by scripts/upload-hero-skins.mjs).
--
-- Sync: pg_cron runs official_sync_enqueue() every 3 hours (pg_net POSTs to the web API) and
-- official_sync_ingest() every 5 minutes (parses finished responses). Moonton refreshes the
-- statistics about once a day, so this keeps the app within a few hours of the website.
-- =====================================================================================

-- Slug used across the app: lower case, apostrophes dropped, other symbols become dashes.
create or replace function public.official_slug(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(lower(replace(replace(coalesce(p_name, ''), '''', ''), '’', '')), '[^a-z0-9]+', '-', 'g'));
$$;

create table if not exists public.official_heroes (
  official_id integer primary key,
  slug text not null unique,
  name text not null,
  roles text[] not null default '{}',
  lanes text[] not null default '{}',
  specialities text[] not null default '{}',
  difficulty smallint,
  -- Moonton's four bars: durability, offense, ability effects, difficulty (0–100).
  ability jsonb not null default '[]'::jsonb,
  lore text,
  skills jsonb not null default '[]'::jsonb,
  relations jsonb not null default '{}'::jsonb,
  source text not null default 'official' check (source = 'official'),
  synced_at timestamptz not null default now()
);

create table if not exists public.official_hero_stats (
  slug text not null,
  bigrank smallint not null check (bigrank in (101, 1, 2, 3, 4, 5, 6, 7, 8, 9)),
  window_days smallint not null check (window_days in (1, 3, 7, 15, 30)),
  win_rate numeric(6, 4),
  pick_rate numeric(6, 4),
  ban_rate numeric(6, 4),
  counters_top jsonb not null default '[]'::jsonb,
  counters_bottom jsonb not null default '[]'::jsonb,
  teammates_top jsonb not null default '[]'::jsonb,
  teammates_bottom jsonb not null default '[]'::jsonb,
  source text not null default 'official' check (source = 'official'),
  synced_at timestamptz not null default now(),
  primary key (slug, bigrank, window_days)
);
create index if not exists official_hero_stats_rank_idx on public.official_hero_stats (bigrank, window_days, win_rate desc);

create table if not exists public.official_patches (
  version text primary key,
  news_id bigint unique,
  title text not null,
  published_at timestamptz,
  hero_changes jsonb not null default '[]'::jsonb,
  source text not null default 'official' check (source = 'official'),
  synced_at timestamptz not null default now()
);

create table if not exists public.hero_skins (
  id bigint primary key,
  hero_slug text not null,
  name text not null,
  tier text not null,
  price text,
  card_path text,
  hd_path text,
  sort_order smallint not null default 0,
  source text not null default 'reference' check (source in ('reference', 'official')),
  updated_at timestamptz not null default now()
);
create index if not exists hero_skins_hero_idx on public.hero_skins (hero_slug, sort_order);

create table if not exists public.official_sync_requests (
  id bigserial primary key,
  net_request_id bigint,
  kind text not null check (kind in ('heroes', 'stats', 'news', 'article')),
  params jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);
create index if not exists official_sync_requests_open_idx on public.official_sync_requests (created_at) where processed_at is null;

-- Public read, no client writes (the sync runs as the table owner).
do $$
declare
  t text;
begin
  foreach t in array array['official_heroes', 'official_hero_stats', 'official_patches', 'hero_skins'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s: public read" on public.%I', t, t);
    execute format('create policy "%s: public read" on public.%I for select to anon, authenticated using (true)', t, t);
  end loop;
  alter table public.official_sync_requests enable row level security;
  drop policy if exists "official_sync_requests: admin read" on public.official_sync_requests;
  create policy "official_sync_requests: admin read" on public.official_sync_requests for select to authenticated using (public.is_admin());
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hero-skins', 'hero-skins', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "hero-skins: public read" on storage.objects;
create policy "hero-skins: public read" on storage.objects for select to anon, authenticated using (bucket_id = 'hero-skins');

-- -------------------------------------------------------------------------------------
-- Parsers (pure: take the API JSON, upsert rows). Tested with fixtures.
-- -------------------------------------------------------------------------------------
create or replace function public.official_lane(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case lower(coalesce(p, ''))
    when 'jungling' then 'jungle' when 'jungle' then 'jungle'
    when 'gold lane' then 'gold' when 'exp lane' then 'exp'
    when 'mid lane' then 'mid' when 'roaming' then 'roam'
    else nullif(lower(p), '') end;
$$;

create or replace function public.official_ingest_heroes(p_payload jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb;
  h jsonb;
  v_count integer := 0;
begin
  for r in select * from jsonb_array_elements(coalesce(p_payload #> '{data,records}', '[]'::jsonb)) loop
    h := r #> '{data,hero,data}';
    continue when h is null or coalesce(h ->> 'name', '') = '';
    insert into public.official_heroes (official_id, slug, name, roles, lanes, specialities, difficulty, ability, lore, skills, relations, synced_at)
    values (
      coalesce((r #>> '{data,hero_id}')::int, (h ->> 'heroid')::int),
      public.official_slug(h ->> 'name'),
      h ->> 'name',
      coalesce((select array_agg(lower(x)) from jsonb_array_elements_text(coalesce(h -> 'sortlabel', '[]'::jsonb)) x where x <> ''), '{}'),
      coalesce((select array_agg(public.official_lane(x)) from jsonb_array_elements_text(coalesce(h -> 'roadsortlabel', '[]'::jsonb)) x where x <> ''), '{}'),
      coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(h -> 'speciality', '[]'::jsonb)) x where x <> ''), '{}'),
      nullif(h ->> 'difficulty', '')::smallint,
      coalesce((select jsonb_agg(to_jsonb(nullif(x, '')::int)) from jsonb_array_elements_text(coalesce(h -> 'abilityshow', '[]'::jsonb)) x), '[]'::jsonb),
      nullif(regexp_replace(coalesce(h ->> 'story', ''), '<[^>]+>', '', 'g'), ''),
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', s ->> 'skillname',
          'cdCost', nullif(s ->> 'skillcd&cost', ''),
          'description', regexp_replace(coalesce(s ->> 'skilldesc', ''), '<[^>]+>', '', 'g'),
          'icon', s ->> 'skillicon'))
        from jsonb_array_elements(coalesce(h -> 'heroskilllist', '[]'::jsonb)) l,
             jsonb_array_elements(coalesce(l -> 'skilllist', '[]'::jsonb)) s
      ), '[]'::jsonb),
      coalesce((
        select jsonb_object_agg(k, jsonb_build_object(
          'description', regexp_replace(coalesce(v ->> 'desc', ''), '<[^>]+>', '', 'g'),
          'officialIds', coalesce(v -> 'target_hero_id', '[]'::jsonb)))
        from jsonb_each(coalesce(r #> '{data,relation}', '{}'::jsonb)) as e(k, v)
      ), '{}'::jsonb),
      now()
    )
    on conflict (official_id) do update set
      slug = excluded.slug, name = excluded.name, roles = excluded.roles, lanes = excluded.lanes,
      specialities = excluded.specialities, difficulty = excluded.difficulty, ability = excluded.ability,
      lore = coalesce(excluded.lore, public.official_heroes.lore), skills = excluded.skills,
      relations = excluded.relations, synced_at = now();
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Turns sub_hero lists into [{slug, officialId, delta, winRate}] using known official ids.
create or replace function public.official_sub_list(p_list jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'officialId', (x ->> 'heroid')::int,
    'slug', oh.slug,
    'delta', round((x ->> 'increase_win_rate')::numeric, 4),
    'winRate', round((x ->> 'hero_win_rate')::numeric, 4)
  ) order by (x ->> 'hero_index')::int nulls last), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_list, '[]'::jsonb)) x
  left join public.official_heroes oh on oh.official_id = (x ->> 'heroid')::int;
$$;

create or replace function public.official_ingest_stats(p_payload jsonb, p_window smallint, p_match_type smallint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb;
  d jsonb;
  v_slug text;
  v_rank smallint;
  v_count integer := 0;
begin
  for r in select * from jsonb_array_elements(coalesce(p_payload #> '{data,records}', '[]'::jsonb)) loop
    d := r -> 'data';
    v_rank := (d ->> 'bigrank')::smallint;
    select slug into v_slug from public.official_heroes where official_id = (d ->> 'main_heroid')::int;
    v_slug := coalesce(v_slug, public.official_slug(d #>> '{main_hero,data,name}'));
    continue when v_slug is null or v_slug = '' or v_rank is null;
    insert into public.official_hero_stats as s (slug, bigrank, window_days, win_rate, pick_rate, ban_rate,
      counters_top, counters_bottom, teammates_top, teammates_bottom, synced_at)
    values (
      v_slug, v_rank, p_window,
      round((d ->> 'main_hero_win_rate')::numeric, 4),
      round((d ->> 'main_hero_appearance_rate')::numeric, 4),
      round((d ->> 'main_hero_ban_rate')::numeric, 4),
      case when p_match_type = 0 then public.official_sub_list(d -> 'sub_hero') else '[]'::jsonb end,
      case when p_match_type = 0 then public.official_sub_list(d -> 'sub_hero_last') else '[]'::jsonb end,
      case when p_match_type = 1 then public.official_sub_list(d -> 'sub_hero') else '[]'::jsonb end,
      case when p_match_type = 1 then public.official_sub_list(d -> 'sub_hero_last') else '[]'::jsonb end,
      now()
    )
    on conflict (slug, bigrank, window_days) do update set
      win_rate = excluded.win_rate, pick_rate = excluded.pick_rate, ban_rate = excluded.ban_rate,
      counters_top = case when p_match_type = 0 then excluded.counters_top else s.counters_top end,
      counters_bottom = case when p_match_type = 0 then excluded.counters_bottom else s.counters_bottom end,
      teammates_top = case when p_match_type = 1 then excluded.teammates_top else s.teammates_top end,
      teammates_bottom = case when p_match_type = 1 then excluded.teammates_bottom else s.teammates_bottom end,
      synced_at = now();
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Patch notes HTML → [{name, slug, direction, lines[]}] for the "Hero Adjustments" section.
create or replace function public.official_parse_patch(p_html text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text;
  v_line text;
  v_in boolean := false;
  v_cur jsonb := null;
  v_out jsonb := '[]'::jsonb;
  m text[];
begin
  v_text := regexp_replace(coalesce(p_html, ''), '<\s*(br|/div|/p|/h[1-6])\s*/?>', E'\n', 'gi');
  v_text := regexp_replace(v_text, '<[^>]+>', '', 'g');
  v_text := replace(replace(replace(v_text, '&nbsp;', ' '), '&gt;', '>'), '&amp;', '&');
  for v_line in select btrim(x) from regexp_split_to_table(v_text, E'\n') x loop
    continue when v_line = '';
    if v_line ~* '^\d+\.\s*hero adjustments' then v_in := true; continue; end if;
    if v_in and v_line ~* '^\d+\.\s*(battlefield|system|equipment|item|emblem|bug|other)' then exit; end if;
    continue when not v_in;
    m := regexp_match(v_line, '^\[([^\]]+)\]\s*\((↑|↓|~)\)$');
    if m is not null and m[1] !~* '^(passive|skill|ultimate|attributes|hero feature|basic attack)' then
      if v_cur is not null then v_out := v_out || jsonb_build_array(v_cur); end if;
      v_cur := jsonb_build_object('name', m[1], 'slug', public.official_slug(m[1]),
        'direction', case m[2] when '↑' then 'buff' when '↓' then 'nerf' else 'adjust' end, 'lines', '[]'::jsonb);
    elsif v_cur is not null and jsonb_array_length(v_cur -> 'lines') < 40 then
      v_cur := jsonb_set(v_cur, '{lines}', (v_cur -> 'lines') || to_jsonb(left(v_line, 300)));
    end if;
  end loop;
  if v_cur is not null then v_out := v_out || jsonb_build_array(v_cur); end if;
  return v_out;
end;
$$;

create or replace function public.official_ingest_article(p_payload jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  d jsonb := p_payload #> '{data,records,0,data}';
  v_version text;
  v_id bigint := (p_payload #>> '{data,records,0,id}')::bigint;
begin
  v_version := substring(coalesce(d ->> 'title', '') from '([0-9]+\.[0-9]+\.[0-9]+)');
  if v_version is null then return null; end if;
  insert into public.official_patches (version, news_id, title, published_at, hero_changes, synced_at)
  values (v_version, v_id, d ->> 'title', to_timestamp(nullif(d ->> 'start_time', '')::bigint / 1000.0),
          public.official_parse_patch(d ->> 'body'), now())
  on conflict (version) do update set title = excluded.title, published_at = excluded.published_at,
    hero_changes = excluded.hero_changes, news_id = coalesce(excluded.news_id, public.official_patches.news_id), synced_at = now();
  return v_version;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Network side (pg_net). Not called in tests.
-- -------------------------------------------------------------------------------------
create or replace function public.official_post(p_source bigint, p_body jsonb, p_kind text, p_params jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  select net.http_post(
    url := 'https://api.gms.moontontech.com/api/gms/source/2669606/' || p_source,
    body := p_body,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 20000
  ) into v_id;
  insert into public.official_sync_requests (net_request_id, kind, params) values (v_id, p_kind, p_params);
end;
$$;

create or replace function public.official_sync_enqueue()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  w record;
  v_rank int;
  v_mt int;
  v_n integer := 0;
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  perform public.official_post(2756564, '{"pageSize":300,"pageIndex":1,"filters":[],"sorts":[],"object":[]}'::jsonb, 'heroes', '{}'::jsonb);
  v_n := v_n + 1;
  for w in select * from (values (1, 2756567), (7, 2756569), (30, 2756570)) as t(days, src) loop
    foreach v_rank in array array[101, 5, 6, 7, 8, 9] loop
      foreach v_mt in array array[0, 1] loop
        perform public.official_post(w.src, jsonb_build_object(
          'pageSize', 300, 'pageIndex', 1, 'sorts', '[]'::jsonb,
          'filters', jsonb_build_array(
            jsonb_build_object('field', 'bigrank', 'operator', 'eq', 'value', v_rank::text),
            jsonb_build_object('field', 'match_type', 'operator', 'eq', 'value', v_mt))),
          'stats', jsonb_build_object('window', w.days, 'rank', v_rank, 'matchType', v_mt));
        v_n := v_n + 1;
      end loop;
    end loop;
  end loop;
  perform public.official_post(2672947, '{"pageSize":5,"pageIndex":1,"filters":[{"field":"channel","operator":"hasAnyOf","value":[2678956]}],"sorts":[{"data":{"field":"start_time","order":"desc"},"type":"sequence"}],"fields":["id","title","start_time"],"object":[2667533]}'::jsonb, 'news', '{}'::jsonb);
  return v_n + 1;
end;
$$;

create or replace function public.official_sync_ingest()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  q record;
  v_body jsonb;
  v_status int;
  v_n integer := 0;
  n jsonb;
  v_version text;
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  -- Heroes first so stats can resolve slugs.
  for q in
    select r.*, resp.status_code, resp.content
    from public.official_sync_requests r
    join net._http_response resp on resp.id = r.net_request_id
    where r.processed_at is null
    order by (r.kind = 'heroes') desc, r.id
  loop
    begin
      v_status := q.status_code;
      if v_status is distinct from 200 then
        update public.official_sync_requests set processed_at = now(), error = 'http ' || coalesce(v_status::text, 'none') where id = q.id;
        continue;
      end if;
      v_body := q.content::jsonb;
      if q.kind = 'heroes' then
        perform public.official_ingest_heroes(v_body);
      elsif q.kind = 'stats' then
        perform public.official_ingest_stats(v_body, (q.params ->> 'window')::smallint, (q.params ->> 'matchType')::smallint);
      elsif q.kind = 'news' then
        for n in select * from jsonb_array_elements(coalesce(v_body #> '{data,records}', '[]'::jsonb)) loop
          v_version := substring(coalesce(n #>> '{data,title}', '') from '([0-9]+\.[0-9]+\.[0-9]+)\s+PATCH');
          if v_version is not null and not exists (select 1 from public.official_patches where version = v_version and jsonb_array_length(hero_changes) > 0) then
            perform public.official_post(2672947, jsonb_build_object('pageSize', 1, 'pageIndex', 1, 'sorts', '[]'::jsonb,
              'filters', jsonb_build_array(jsonb_build_object('field', 'id', 'operator', 'eq', 'value', n ->> 'id')),
              'object', '[2667533]'::jsonb), 'article', jsonb_build_object('newsId', n ->> 'id'));
          end if;
        end loop;
      elsif q.kind = 'article' then
        perform public.official_ingest_article(v_body);
      end if;
      update public.official_sync_requests set processed_at = now() where id = q.id;
      v_n := v_n + 1;
    exception when others then
      update public.official_sync_requests set processed_at = now(), error = left(sqlerrm, 300) where id = q.id;
    end;
  end loop;
  -- Requests whose response never arrived.
  update public.official_sync_requests set processed_at = now(), error = 'no response'
    where processed_at is null and created_at < now() - interval '2 hours';
  delete from public.official_sync_requests where created_at < now() - interval '7 days';
  return v_n;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.official_ingest_heroes(jsonb)', 'public.official_sub_list(jsonb)',
    'public.official_ingest_stats(jsonb, smallint, smallint)', 'public.official_ingest_article(jsonb)',
    'public.official_post(bigint, jsonb, text, jsonb)', 'public.official_sync_enqueue()', 'public.official_sync_ingest()',
    'public.official_slug(text)', 'public.official_lane(text)', 'public.official_parse_patch(text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

-- Admin "sync now" button.
create or replace function public.admin_official_sync_now()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  return public.official_sync_enqueue();
end;
$$;
revoke all on function public.admin_official_sync_now() from public, anon;
grant execute on function public.admin_official_sync_now() to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    if exists (select 1 from cron.job where jobname = 'official-sync-enqueue') then perform cron.unschedule('official-sync-enqueue'); end if;
    if exists (select 1 from cron.job where jobname = 'official-sync-ingest') then perform cron.unschedule('official-sync-ingest'); end if;
    perform cron.schedule('official-sync-enqueue', '7 */3 * * *', 'select public.official_sync_enqueue()');
    perform cron.schedule('official-sync-ingest', '*/5 * * * *', 'select public.official_sync_ingest()');
  end if;
end;
$$;
