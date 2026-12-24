-- =====================================================================================
-- 042: Academy (map, lessons, trainer, Pro)
--
--   * academy_progress      Best quiz result of a player in each lesson.
--   * training_runs         Last-hit trainer. The server gives the seed and replays the taps, so the
--                           score on the leaderboard is computed here, never sent by the app.
--   * pro_entitlements      Who has Pro and until when. Sold through Google Play only (later); a super
--                           admin can grant days. Nothing is unlocked by the app itself.
-- =====================================================================================

-- 1. Lessons ---------------------------------------------------------------------------
create table public.academy_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_slug text not null check (lesson_slug ~ '^[a-z][a-z0-9-]{1,40}$'),
  score smallint not null check (score between 0 and 3),
  passed boolean generated always as (score >= 2) stored,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_slug)
);
alter table public.academy_progress enable row level security;
create policy "academy_progress: own read" on public.academy_progress for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.academy_progress from anon, authenticated;
revoke all on public.academy_progress from anon;

create or replace function public.save_lesson_result(p_lesson text, p_score integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.academy_progress where user_id = v_user) >= 100
     and not exists (select 1 from public.academy_progress where user_id = v_user and lesson_slug = p_lesson) then
    raise exception 'too many lessons' using errcode = 'check_violation';
  end if;
  insert into public.academy_progress as a (user_id, lesson_slug, score) values (v_user, p_lesson, p_score)
    on conflict (user_id, lesson_slug) do update set score = greatest(a.score, excluded.score), updated_at = now();
end;
$$;
revoke all on function public.save_lesson_result(text, integer) from public, anon;
grant execute on function public.save_lesson_result(text, integer) to authenticated;

-- 2. Trainer ---------------------------------------------------------------------------
create table public.training_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  seed integer not null check (seed >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  gold integer,
  last_hits integer,
  check ((finished_at is null) = (gold is null) and (gold is null) = (last_hits is null))
);
create index training_runs_board_idx on public.training_runs (finished_at desc, gold desc) where finished_at is not null;
create index training_runs_user_idx on public.training_runs (user_id, started_at desc);
alter table public.training_runs enable row level security;
create policy "training_runs: own read" on public.training_runs for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.training_runs from anon, authenticated;
revoke all on public.training_runs from anon;

create or replace function public._imul32(a bigint, b bigint)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select (((a & 65535) * b) + ((((a >> 16) * b) & 65535) << 16)) & 4294967295;
$$;

-- The same rules as apps/mobile/src/domain/academy/lasthit.ts, checked against it in the tests.
create or replace function public.replay_training(p_seed integer, p_taps jsonb)
returns table (gold integer, last_hits integer)
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_duration constant integer := 40000;
  c_damage constant integer := 24;
  c_cooldown constant integer := 300;
  a bigint := p_seed;
  t bigint;
  u double precision;
  -- creeps
  c_slot integer[] := '{}'; c_spawn integer[] := '{}'; c_siege boolean[] := '{}'; c_max integer[] := '{}';
  c_first integer[] := '{}'; c_last integer[] := '{}'; c_extra integer[] := '{}'; c_closed boolean[] := '{}';
  b_at integer[] := '{}'; b_dmg integer[] := '{}';
  v_slot integer; v_clock integer; v_siege boolean; v_max integer; v_pace double precision; v_hp integer; v_at integer; v_dmg integer;
  v_from integer; n integer := 0; i integer; j integer;
  v_tap jsonb; v_t integer; v_s integer; v_hit integer; v_swing integer := -1000000; v_combo integer := 0;
begin
  gold := 0; last_hits := 0;
  for v_slot in 0..3 loop
    v_clock := 400 + v_slot * 1300;
    loop
      a := (a + 1831565813) & 4294967295; t := public._imul32(a # (a >> 15), 1 | a);
      t := ((t + public._imul32(t # (t >> 7), 61 | t)) & 4294967295) # t; u := (t # (t >> 14))::double precision / 4294967296::double precision;
      v_siege := u < 0.18::double precision;
      v_max := case when v_siege then 160 else 100 end;
      v_pace := 620::double precision - 240::double precision * (v_clock::double precision / c_duration::double precision);
      v_hp := v_max; v_at := v_clock + 500; v_from := coalesce(array_length(b_at, 1), 0) + 1;
      while v_hp > 0 loop
        a := (a + 1831565813) & 4294967295; t := public._imul32(a # (a >> 15), 1 | a);
        t := ((t + public._imul32(t # (t >> 7), 61 | t)) & 4294967295) # t; u := (t # (t >> 14))::double precision / 4294967296::double precision;
        v_at := v_at + floor(v_pace * (0.75::double precision + u * 0.5::double precision) + 0.5::double precision)::integer;
        a := (a + 1831565813) & 4294967295; t := public._imul32(a # (a >> 15), 1 | a);
        t := ((t + public._imul32(t # (t >> 7), 61 | t)) & 4294967295) # t; u := (t # (t >> 14))::double precision / 4294967296::double precision;
        v_dmg := floor((case when v_siege then 11 else 7 end)::double precision + u * 6::double precision + 0.5::double precision)::integer;
        b_at := b_at || v_at; b_dmg := b_dmg || v_dmg;
        v_hp := v_hp - v_dmg;
      end loop;
      exit when v_at > c_duration - 300;
      n := n + 1;
      c_slot := c_slot || v_slot; c_spawn := c_spawn || v_clock; c_siege := c_siege || v_siege; c_max := c_max || v_max;
      c_first := c_first || v_from; c_last := c_last || coalesce(array_length(b_at, 1), 0); c_extra := c_extra || 0; c_closed := c_closed || false;
      a := (a + 1831565813) & 4294967295; t := public._imul32(a # (a >> 15), 1 | a);
      t := ((t + public._imul32(t # (t >> 7), 61 | t)) & 4294967295) # t; u := (t # (t >> 14))::double precision / 4294967296::double precision;
      v_clock := v_at + 500 + floor(u * 900::double precision + 0.5::double precision)::integer;
    end loop;
  end loop;

  for v_tap in select e from jsonb_array_elements(p_taps) with ordinality as x(e, o) order by o loop
    v_s := (v_tap ->> 0)::integer; v_t := (v_tap ->> 1)::integer;
    v_hit := null;
    for i in 1..n loop
      if c_closed[i] or c_spawn[i] > v_t then continue; end if;
      v_hp := c_max[i] - c_extra[i];
      for j in c_first[i]..c_last[i] loop
        exit when b_at[j] > v_t;
        v_hp := v_hp - b_dmg[j];
      end loop;
      if v_hp <= 0 then
        c_closed[i] := true; v_combo := 0;
      elsif c_slot[i] = v_s and v_hit is null then
        v_hit := i; v_dmg := v_hp;
      end if;
    end loop;
    if v_t - v_swing < c_cooldown or v_hit is null then continue; end if;
    v_swing := v_t;
    if v_dmg > c_damage then
      c_extra[v_hit] := c_extra[v_hit] + c_damage; v_combo := 0;
    else
      c_closed[v_hit] := true;
      gold := gold + (case when c_siege[v_hit] then 45 else 20 end) + least(v_combo * 2, 10);
      last_hits := last_hits + 1; v_combo := v_combo + 1;
    end if;
  end loop;
  return next;
end;
$$;
revoke all on function public._imul32(bigint, bigint) from public, anon, authenticated;
revoke all on function public.replay_training(integer, jsonb) from public, anon, authenticated;

create or replace function public.start_training_run()
returns table (id uuid, seed integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if public.is_user_suspended(v_user) then
    raise exception 'account suspended' using errcode = 'insufficient_privilege', hint = 'account_suspended';
  end if;
  if (select count(*) from public.training_runs r where r.user_id = v_user and r.started_at > now() - interval '1 hour') >= 60 then
    raise exception 'training limit reached' using errcode = 'check_violation';
  end if;
  delete from public.training_runs r where r.user_id = v_user and r.finished_at is null and r.started_at < now() - interval '1 hour';
  return query insert into public.training_runs as r (user_id, seed)
    values (v_user, floor(random() * 2147483647)::integer) returning r.id, r.seed;
end;
$$;
revoke all on function public.start_training_run() from public, anon;
grant execute on function public.start_training_run() to authenticated;

create or replace function public.finish_training_run(p_run_id uuid, p_taps jsonb)
returns table (gold integer, last_hits integer, record boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_run public.training_runs;
  v_prev integer := -1;
  v_t integer;
  v_tap jsonb;
  v_best integer;
begin
  select * into v_run from public.training_runs r where r.id = p_run_id and r.user_id = v_user for update;
  if v_run.id is null then
    raise exception 'run not found' using errcode = 'no_data_found';
  end if;
  if v_run.finished_at is not null then
    raise exception 'run already finished' using errcode = 'check_violation';
  end if;
  -- A round lasts 40 seconds; an answer that comes sooner was not played.
  if now() < v_run.started_at + interval '39 seconds' or now() > v_run.started_at + interval '10 minutes' then
    raise exception 'run timing is not valid' using errcode = 'check_violation';
  end if;
  if jsonb_typeof(p_taps) is distinct from 'array' or jsonb_array_length(p_taps) > 200 then
    raise exception 'taps are not valid' using errcode = 'check_violation';
  end if;
  for v_tap in select e from jsonb_array_elements(p_taps) with ordinality as x(e, o) order by o loop
    if jsonb_typeof(v_tap) <> 'array' or v_tap::text !~ '^\[[0-3], [0-9]{1,5}\]$' then
      raise exception 'taps are not valid' using errcode = 'check_violation';
    end if;
    v_t := (v_tap ->> 1)::integer;
    if v_t < v_prev or v_t >= 40000 then
      raise exception 'taps are not valid' using errcode = 'check_violation';
    end if;
    v_prev := v_t;
  end loop;
  select max(r.gold) into v_best from public.training_runs r where r.user_id = v_user;
  select s.gold, s.last_hits into gold, last_hits from public.replay_training(v_run.seed, p_taps) s;
  update public.training_runs r set finished_at = now(), gold = finish_training_run.gold, last_hits = finish_training_run.last_hits where r.id = v_run.id;
  record := gold > coalesce(v_best, 0);
  return next;
end;
$$;
revoke all on function public.finish_training_run(uuid, jsonb) from public, anon;
grant execute on function public.finish_training_run(uuid, jsonb) to authenticated;

-- Best round of each player in the last 7 days. Follows the same privacy choices as the XP leaderboard.
create or replace function public.get_training_leaderboard(p_limit integer default 10)
returns table (rank bigint, player_number bigint, display_name text, gold integer)
language sql
stable
security definer
set search_path = ''
as $$
  select rank() over (order by b.gold desc), p.player_number, p.display_name, b.gold
  from (select r.user_id, max(r.gold) as gold from public.training_runs r
        where r.finished_at > now() - interval '7 days' and r.gold > 0 group by r.user_id) b
  join public.profiles p on p.id = b.user_id
  where p.show_on_leaderboard and p.profile_visibility <> 'private' and not public.is_user_suspended(p.id)
  order by b.gold desc, p.player_number
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;
revoke all on function public.get_training_leaderboard(integer) from public;
grant execute on function public.get_training_leaderboard(integer) to anon, authenticated;

-- 3. Pro -------------------------------------------------------------------------------
create table public.pro_entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active_until timestamptz not null,
  source text not null check (source in ('google_play', 'admin')),
  updated_at timestamptz not null default now()
);
alter table public.pro_entitlements enable row level security;
create policy "pro_entitlements: own read" on public.pro_entitlements for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
revoke insert, update, delete, truncate on public.pro_entitlements from anon, authenticated;
revoke all on public.pro_entitlements from anon;

create or replace function public.admin_grant_pro(p_user_id uuid, p_days integer, p_reason text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_until timestamptz;
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  if p_days is null or p_days < 0 or p_days > 366 then
    raise exception 'days must be 0-366' using errcode = 'check_violation', hint = 'bad_days';
  end if;
  if p_days = 0 then
    delete from public.pro_entitlements where user_id = p_user_id and source = 'admin';
  else
    insert into public.pro_entitlements as e (user_id, active_until, source) values (p_user_id, now() + make_interval(days => p_days), 'admin')
      on conflict (user_id) do update set active_until = greatest(e.active_until, now()) + make_interval(days => p_days), updated_at = now()
      returning active_until into v_until;
  end if;
  perform public._admin_audit('update', 'pro_entitlements', p_user_id::text, null, jsonb_build_object('op', 'grant_pro', 'days', p_days, 'until', v_until, 'reason', v_reason));
  return v_until;
end;
$$;
revoke all on function public.admin_grant_pro(uuid, integer, text) from public, anon;
grant execute on function public.admin_grant_pro(uuid, integer, text) to authenticated;
