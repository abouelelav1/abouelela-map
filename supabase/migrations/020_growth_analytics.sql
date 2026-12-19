-- =====================================================================================
-- MOBA PRO — Migration 020: growth analytics (owner plan 1.4)
--
--   * The app sends anonymous product events (screen views, feature use) in small batches
--     through `log_analytics_events`. Nobody can read or write the table directly.
--   * No personal data: an install id (random, made on the device), the account id when signed
--     in, the event name, the screen path with ids masked, and a small props object.
--   * Admins read aggregates only: daily actives, top events / screens, retention cohorts
--     (D1 / D7 / D30) and ordered funnels.
--   * `analytics_purge` keeps 180 days (schedule it with pg_cron).
-- =====================================================================================

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  install_id uuid not null,
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (name ~ '^[a-z][a-z0-9_]{1,47}$'),
  screen text check (screen is null or char_length(screen) <= 80),
  props jsonb not null default '{}'::jsonb check (jsonb_typeof(props) = 'object' and pg_column_size(props) <= 2048),
  platform text not null default 'android' check (platform in ('android', 'ios', 'web')),
  app_version text check (app_version is null or char_length(app_version) <= 20),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now()
);
create index if not exists analytics_events_time_idx on public.analytics_events (occurred_at);
create index if not exists analytics_events_install_idx on public.analytics_events (install_id, occurred_at);
create index if not exists analytics_events_name_idx on public.analytics_events (name, occurred_at);
create index if not exists analytics_events_user_idx on public.analytics_events (user_id) where user_id is not null;

alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from anon, authenticated;

-- Batch insert from the app (guests too). Max 50 events a call, 600 a minute per install.
create or replace function public.log_analytics_events(
  p_install_id uuid,
  p_platform text,
  p_app_version text,
  p_events jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_event jsonb;
  v_at timestamptz;
  v_count integer := 0;
begin
  if p_install_id is null then
    raise exception 'install id required' using errcode = 'check_violation';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'events must be an array' using errcode = 'check_violation';
  end if;
  if jsonb_array_length(p_events) > 50 then
    raise exception 'too many events in one batch (max 50)' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.analytics_events
       where install_id = p_install_id and received_at > now() - interval '1 minute') >= 600 then
    raise exception 'rate limited' using errcode = 'check_violation';
  end if;

  for v_event in select * from jsonb_array_elements(p_events) loop
    -- Bad items are skipped, not fatal: one broken event must not lose the batch.
    if jsonb_typeof(v_event) <> 'object' or coalesce(v_event ->> 'name', '') !~ '^[a-z][a-z0-9_]{1,47}$' then
      continue;
    end if;
    begin
      v_at := (v_event ->> 'at')::timestamptz;
    exception when others then
      v_at := null;
    end;
    -- Clocks lie: accept up to 7 days back (offline queue) and 5 minutes ahead.
    if v_at is null or v_at < now() - interval '7 days' or v_at > now() + interval '5 minutes' then
      v_at := now();
    end if;
    begin
      insert into public.analytics_events (install_id, user_id, name, screen, props, platform, app_version, occurred_at)
      values (
        p_install_id,
        v_user,
        v_event ->> 'name',
        left(nullif(v_event ->> 'screen', ''), 80),
        case when jsonb_typeof(v_event -> 'props') = 'object' and pg_column_size(v_event -> 'props') <= 2048
             then v_event -> 'props' else '{}'::jsonb end,
        case when p_platform in ('android', 'ios', 'web') then p_platform else 'android' end,
        left(nullif(p_app_version, ''), 20),
        v_at
      );
      v_count := v_count + 1;
    exception when check_violation then
      continue;
    end;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.log_analytics_events(uuid, text, text, jsonb) from public;
grant execute on function public.log_analytics_events(uuid, text, text, jsonb) to anon, authenticated;

create or replace function public._analytics_admin_guard()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke all on function public._analytics_admin_guard() from public, anon, authenticated;

-- Daily active installs / signed-in users / events (Cairo days).
create or replace function public.analytics_daily_active(p_days integer default 30)
returns table (day date, installs integer, users integer, events integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._analytics_admin_guard();
  return query
    select (e.occurred_at at time zone 'Africa/Cairo')::date as day,
           count(distinct e.install_id)::int,
           count(distinct e.user_id)::int,
           count(*)::int
      from public.analytics_events e
     where e.occurred_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 180))
     group by 1
     order by 1;
end;
$$;

create or replace function public.analytics_top_events(p_days integer default 30, p_limit integer default 20)
returns table (name text, events integer, installs integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._analytics_admin_guard();
  return query
    select e.name, count(*)::int, count(distinct e.install_id)::int
      from public.analytics_events e
     where e.occurred_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 180))
     group by e.name
     order by 2 desc, 1
     limit least(greatest(coalesce(p_limit, 20), 1), 100);
end;
$$;

-- Screens by views, and how often a screen was the last one of a session (exits).
-- A session ends after 30 minutes without events.
create or replace function public.analytics_top_screens(p_days integer default 30, p_limit integer default 20)
returns table (screen text, views integer, installs integer, exits integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._analytics_admin_guard();
  return query
    with views as (
      select e.install_id, e.screen, e.occurred_at,
             lead(e.occurred_at) over (partition by e.install_id order by e.occurred_at) as next_at
        from public.analytics_events e
       where e.name = 'screen_view' and e.screen is not null
         and e.occurred_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 180))
    )
    select v.screen,
           count(*)::int,
           count(distinct v.install_id)::int,
           count(*) filter (where v.next_at is null or v.next_at > v.occurred_at + interval '30 minutes')::int
      from views v
     group by v.screen
     order by 2 desc, 1
     limit least(greatest(coalesce(p_limit, 20), 1), 100);
end;
$$;

-- Retention: installs grouped by first day seen, and how many came back on day 1 / 7 / 30.
create or replace function public.analytics_retention(p_cohort_days integer default 30)
returns table (cohort date, installs integer, d1 integer, d7 integer, d30 integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._analytics_admin_guard();
  return query
    with days as (
      select e.install_id, (e.occurred_at at time zone 'Africa/Cairo')::date as day
        from public.analytics_events e
       group by 1, 2
    ),
    firsts as (
      select d.install_id, min(d.day) as first_day from days d group by 1
    )
    select f.first_day,
           count(*)::int,
           count(*) filter (where exists (select 1 from days d where d.install_id = f.install_id and d.day = f.first_day + 1))::int,
           count(*) filter (where exists (select 1 from days d where d.install_id = f.install_id and d.day = f.first_day + 7))::int,
           count(*) filter (where exists (select 1 from days d where d.install_id = f.install_id and d.day = f.first_day + 30))::int
      from firsts f
     where f.first_day >= (now() at time zone 'Africa/Cairo')::date - least(greatest(coalesce(p_cohort_days, 30), 1), 180)
     group by f.first_day
     order by f.first_day;
end;
$$;

-- Ordered funnel: installs that did step 1, then step 2 after it, and so on (2–8 steps).
create or replace function public.analytics_funnel(p_steps text[], p_days integer default 30)
returns table (step integer, name text, installs integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_n integer := coalesce(array_length(p_steps, 1), 0);
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 180));
  v_reached jsonb := '{}'::jsonb; -- install_id -> time the previous step was reached
  v_next jsonb;
  i integer;
begin
  perform public._analytics_admin_guard();
  if v_n < 2 or v_n > 8 then
    raise exception 'a funnel needs 2 to 8 steps' using errcode = 'check_violation';
  end if;
  for i in 1 .. v_n loop
    select coalesce(jsonb_object_agg(x.install_id, x.at), '{}'::jsonb) into v_next
      from (
        select e.install_id::text as install_id, min(e.occurred_at) as at
          from public.analytics_events e
         where e.name = p_steps[i]
           and e.occurred_at >= v_since
           and (i = 1 or (v_reached ? e.install_id::text and e.occurred_at >= (v_reached ->> e.install_id::text)::timestamptz))
         group by e.install_id
      ) x;
    v_reached := v_next;
    step := i;
    name := p_steps[i];
    installs := (select count(*) from jsonb_object_keys(v_reached))::int;
    return next;
  end loop;
end;
$$;

revoke all on function public.analytics_daily_active(integer) from public, anon;
revoke all on function public.analytics_top_events(integer, integer) from public, anon;
revoke all on function public.analytics_top_screens(integer, integer) from public, anon;
revoke all on function public.analytics_retention(integer) from public, anon;
revoke all on function public.analytics_funnel(text[], integer) from public, anon;
grant execute on function public.analytics_daily_active(integer) to authenticated;
grant execute on function public.analytics_top_events(integer, integer) to authenticated;
grant execute on function public.analytics_top_screens(integer, integer) to authenticated;
grant execute on function public.analytics_retention(integer) to authenticated;
grant execute on function public.analytics_funnel(text[], integer) to authenticated;

-- Keep 180 days. Schedule: select cron.schedule('analytics-purge', '30 3 * * *', 'select public.analytics_purge()');
create or replace function public.analytics_purge()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.analytics_events where occurred_at < now() - interval '180 days';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.analytics_purge() from public, anon, authenticated;
