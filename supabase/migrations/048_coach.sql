-- =====================================================================================
-- 048: The coach (owner request 2026-12-25, phase 5)
--
--   * coach_items        The server's copy of the grades of every map situation and test question.
--                        Written by `npm run coach:sql` from packages/shared/seed/coach-*.json.
--   * coach_rewards      What a good decision or a new level pays, and how often a day. Admins edit it.
--   * coach_progress     Best decision of a player in each map situation.
--   * hero_assessments   A player's level with each hero, from the five-question test.
--
-- The app sends the choices; the grade, the level and the prize are worked out here. The answers are
-- also inside the app (it must explain them offline), so what bounds a modified app is that every
-- situation pays once, every level pays once, and both have a daily limit.
-- =====================================================================================

create table public.coach_items (
  key text primary key check (key ~ '^(map|q):[a-z0-9-]+$'),
  -- Set for questions written for one hero.
  hero_slug text,
  focus text not null check (focus in ('combo', 'timing', 'map', 'farm', 'positioning')),
  grades jsonb not null check (jsonb_typeof(grades) = 'object'),
  is_active boolean not null default true
);
alter table public.coach_items enable row level security;
create policy "coach_items: admin read" on public.coach_items for select to authenticated using ((select public.is_admin()));
revoke all on public.coach_items from anon;
revoke insert, update, delete, truncate on public.coach_items from authenticated;

create table public.coach_rewards (
  kind text primary key check (kind in ('map', 'test')),
  coins integer not null check (coins between 0 and 200),
  xp integer not null check (xp between 0 and 200),
  -- Paid decisions or levels a day.
  per_day integer not null check (per_day between 0 and 50),
  updated_at timestamptz not null default now()
);
insert into public.coach_rewards (kind, coins, xp, per_day) values ('map', 5, 15, 5), ('test', 10, 30, 3);
alter table public.coach_rewards enable row level security;
create policy "coach_rewards: public read" on public.coach_rewards for select to anon, authenticated using (true);
create policy "coach_rewards: admin update" on public.coach_rewards for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke insert, update, delete, truncate on public.coach_rewards from anon;
revoke insert, delete, truncate on public.coach_rewards from authenticated;
create trigger audit_coach_rewards after insert or update or delete on public.coach_rewards for each row execute function public.audit_row_change('kind');

create table public.coach_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_key text not null references public.coach_items (key) on update cascade on delete cascade,
  best_grade smallint not null check (best_grade between 0 and 100),
  attempts integer not null default 1 check (attempts > 0),
  -- The day this situation paid; it never pays again.
  paid_on date,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_key)
);
create index coach_progress_item_idx on public.coach_progress (item_key);
alter table public.coach_progress enable row level security;
create policy "coach_progress: own or admin read" on public.coach_progress for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke all on public.coach_progress from anon;
revoke insert, update, delete, truncate on public.coach_progress from authenticated;

create table public.hero_assessments (
  user_id uuid not null references auth.users (id) on delete cascade,
  hero_slug text not null check (hero_slug ~ '^[a-z0-9-]{2,40}$'),
  -- The best level reached stays; the score and weak points are those of the last test.
  level text not null check (level in ('beginner', 'intermediate', 'pro', 'master')),
  best_score smallint not null check (best_score between 0 and 100),
  last_score smallint not null check (last_score between 0 and 100),
  weak text[] not null default '{}',
  attempts integer not null default 1 check (attempts > 0),
  taken_on date not null,
  paid_on date,
  updated_at timestamptz not null default now(),
  primary key (user_id, hero_slug)
);
alter table public.hero_assessments enable row level security;
create policy "hero_assessments: own or admin read" on public.hero_assessments for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke all on public.hero_assessments from anon;
revoke insert, update, delete, truncate on public.hero_assessments from authenticated;

-- Same limits as LEVEL_FROM in packages/shared/src/coach.ts.
create or replace function public._coach_level(p_score integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_score >= 90 then 'master' when p_score >= 70 then 'pro' when p_score >= 50 then 'intermediate' else 'beginner' end;
$$;
revoke all on function public._coach_level(integer) from public, anon, authenticated;

-- One decision on the map. The first try pays most; finding it later pays half of the XP.
create or replace function public.submit_coach_decision(p_scenario text, p_choice text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._arcade_actor();
  v_key text := 'map:' || p_scenario;
  i public.coach_items;
  o public.coach_progress;
  g public.coach_rewards;
  v_grade integer;
  v_coins integer := 0;
  v_xp integer := 0;
  v_day date := public._arcade_day();
begin
  select * into i from public.coach_items where key = v_key and is_active;
  if i.key is null then
    raise exception 'situation not found' using errcode = 'no_data_found';
  end if;
  v_grade := (i.grades ->> p_choice)::integer;
  if v_grade is null then
    raise exception 'bad answer' using errcode = 'check_violation';
  end if;
  select * into o from public.coach_progress where user_id = v_me and item_key = v_key;

  if v_grade = 100 and o.paid_on is null then
    select * into g from public.coach_rewards where kind = 'map';
    if (select count(*) from public.coach_progress where user_id = v_me and paid_on = v_day) < g.per_day then
      v_coins := case when o.user_id is null then g.coins else 0 end;
      v_xp := case when o.user_id is null then g.xp else g.xp / 2 end;
    end if;
  end if;

  insert into public.coach_progress (user_id, item_key, best_grade, paid_on)
    values (v_me, v_key, v_grade, case when v_coins + v_xp > 0 then v_day end)
    on conflict (user_id, item_key) do update set
      best_grade = greatest(coach_progress.best_grade, excluded.best_grade),
      attempts = coach_progress.attempts + 1,
      paid_on = coalesce(coach_progress.paid_on, excluded.paid_on),
      updated_at = now();
  if v_coins + v_xp > 0 then
    perform public.apply_wallet_delta(v_me, 'reward', v_coins, v_xp, null, 'coach:' || v_key || ':' || v_me::text, 'Coach situation');
  end if;
  return jsonb_build_object('grade', v_grade, 'coins', v_coins, 'xp', v_xp);
end;
$$;
revoke all on function public.submit_coach_decision(text, text) from public, anon;
grant execute on function public.submit_coach_decision(text, text) to authenticated;

-- The level test of a hero. p_answers: {"q:chou-1": "a", …, "map:lord-started": "b"}. Counts once a day per hero.
create or replace function public.submit_hero_test(p_hero text, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._arcade_actor();
  v_day date := public._arcade_day();
  v_levels constant text[] := array['beginner', 'intermediate', 'pro', 'master'];
  o public.hero_assessments;
  g public.coach_rewards;
  v_items integer;
  v_own integer;
  v_own_all integer;
  v_score integer;
  v_level text;
  v_weak text[];
  v_up integer;
  v_coins integer := 0;
  v_xp integer := 0;
begin
  if not exists (select 1 from public.official_heroes where slug = p_hero) then
    raise exception 'hero not found' using errcode = 'no_data_found';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_answers)) <> 5 then
    raise exception 'bad answer' using errcode = 'check_violation';
  end if;
  select count(*), count(i.hero_slug), round(avg(coalesce((i.grades ->> a.value)::integer, 0)))::integer
    into v_items, v_own, v_score
    from jsonb_each_text(p_answers) a
    join public.coach_items i on i.key = a.key and i.is_active and (i.hero_slug is null or i.hero_slug = p_hero);
  -- A hero with his own questions is tested on them.
  select count(*) into v_own_all from public.coach_items where hero_slug = p_hero and is_active;
  if v_items <> 5 or v_own < least(4, v_own_all) then
    raise exception 'bad answer' using errcode = 'check_violation';
  end if;

  select * into o from public.hero_assessments where user_id = v_me and hero_slug = p_hero;
  if o.taken_on = v_day then
    raise exception 'already used today' using errcode = 'check_violation';
  end if;
  v_level := public._coach_level(v_score);
  select coalesce(array_agg(w.focus order by w.lost desc, w.focus), '{}') into v_weak from (
    select i.focus, sum(100 - coalesce((i.grades ->> a.value)::integer, 0)) as lost
    from jsonb_each_text(p_answers) a join public.coach_items i on i.key = a.key
    group by i.focus) w where w.lost > 0;

  -- Every level above the best one so far pays; being a beginner does not.
  v_up := greatest(0, array_position(v_levels, v_level) - coalesce(array_position(v_levels, o.level), 1));
  if v_up > 0 then
    select * into g from public.coach_rewards where kind = 'test';
    if (select count(*) from public.hero_assessments where user_id = v_me and paid_on = v_day) < g.per_day then
      v_coins := g.coins;
      v_xp := g.xp * v_up;
    end if;
  end if;

  insert into public.hero_assessments (user_id, hero_slug, level, best_score, last_score, weak, taken_on, paid_on)
    values (v_me, p_hero, v_level, v_score, v_score, v_weak, v_day, case when v_coins + v_xp > 0 then v_day end)
    on conflict (user_id, hero_slug) do update set
      level = case when excluded.best_score > hero_assessments.best_score then excluded.level else hero_assessments.level end,
      best_score = greatest(hero_assessments.best_score, excluded.best_score),
      last_score = excluded.last_score,
      weak = excluded.weak,
      attempts = hero_assessments.attempts + 1,
      taken_on = excluded.taken_on,
      paid_on = coalesce(excluded.paid_on, hero_assessments.paid_on),
      updated_at = now();
  if v_coins + v_xp > 0 then
    perform public.apply_wallet_delta(v_me, 'reward', v_coins, v_xp, null, 'coach:test:' || p_hero || ':' || v_level || ':' || v_me::text, 'Hero level test');
  end if;
  return jsonb_build_object('score', v_score, 'level', v_level, 'weak', to_jsonb(v_weak), 'coins', v_coins, 'xp', v_xp);
end;
$$;
revoke all on function public.submit_hero_test(text, jsonb) from public, anon;
grant execute on function public.submit_hero_test(text, jsonb) to authenticated;

-- A player's tested heroes on his public card, best first. Private and blocked profiles show nothing.
create or replace function public.get_player_hero_levels(p_player_number bigint)
returns table (hero_slug text, level text, score smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select h.hero_slug, h.level, h.best_score
  from public.profiles p
  join public.hero_assessments h on h.user_id = p.id
  where p.player_number = p_player_number
    and public.can_view_profile(p.id)
  order by h.best_score desc, h.updated_at desc
  limit 12;
$$;
revoke all on function public.get_player_hero_levels(bigint) from public;
grant execute on function public.get_player_hero_levels(bigint) to anon, authenticated;

-- What the coach gave out and what players get wrong, last 7 days.
create or replace function public.admin_coach_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from date := public._arcade_day() - 6;
begin
  perform public._admin_view_guard();
  return jsonb_build_object(
    'situations', (select count(*) from public.coach_progress where updated_at >= v_from),
    'tests', (select count(*) from public.hero_assessments where taken_on >= v_from),
    'players', (select count(*) from (select user_id from public.coach_progress where updated_at >= v_from union select user_id from public.hero_assessments where taken_on >= v_from) u),
    'coins', (select coalesce(sum(coins_delta), 0) from public.wallet_transactions where external_ref like 'coach:%' and created_at >= v_from),
    'weak', (select coalesce(jsonb_object_agg(x.focus, x.n), '{}'::jsonb) from (
      select w as focus, count(*) as n from public.hero_assessments h, unnest(h.weak) w where h.taken_on >= v_from group by w) x));
end;
$$;
revoke all on function public.admin_coach_stats() from public, anon;
grant execute on function public.admin_coach_stats() to authenticated;

-- Grades (generated: npm run coach:sql) ---------------------------------------------------
insert into public.coach_items (key, hero_slug, focus, grades) values
  ('map:lord-started', null, 'map', '{"a":0,"b":100,"c":50}'),
  ('map:turtle-first-bush', null, 'positioning', '{"a":100,"b":50,"c":0}'),
  ('map:siege-without-wave', null, 'timing', '{"a":50,"b":0,"c":100}'),
  ('map:flank-the-carry', null, 'timing', '{"a":100,"b":50,"c":0}'),
  ('map:gold-lane-missing', null, 'map', '{"a":0,"b":100,"c":50}'),
  ('map:mid-first-rotation', null, 'map', '{"a":50,"b":0,"c":100}'),
  ('map:exp-wave-or-turtle', null, 'farm', '{"a":100,"b":50,"c":0}'),
  ('map:turn-and-peel', null, 'positioning', '{"a":0,"b":100,"c":0}'),
  ('map:three-kills-lord', null, 'map', '{"a":50,"b":0,"c":100}'),
  ('map:defend-the-lord-push', null, 'positioning', '{"a":0,"b":100,"c":0}'),
  ('map:enemy-jungler-seen', null, 'farm', '{"a":0,"b":50,"c":100}'),
  ('map:dark-river-late', null, 'positioning', '{"a":50,"b":0,"c":100}'),
  ('q:tigreal-1', 'tigreal', 'timing', '{"a":100,"b":0,"c":50}'),
  ('q:tigreal-2', 'tigreal', 'combo', '{"a":0,"b":100,"c":50}'),
  ('q:tigreal-3', 'tigreal', 'positioning', '{"a":0,"b":100,"c":50}'),
  ('q:tigreal-4', 'tigreal', 'map', '{"a":100,"b":0,"c":50}'),
  ('q:franco-1', 'franco', 'timing', '{"a":100,"b":50,"c":0}'),
  ('q:franco-2', 'franco', 'combo', '{"a":100,"b":50,"c":0}'),
  ('q:franco-3', 'franco', 'positioning', '{"a":0,"b":50,"c":100}'),
  ('q:franco-4', 'franco', 'map', '{"a":0,"b":100,"c":50}'),
  ('q:chou-1', 'chou', 'combo', '{"a":50,"b":100,"c":0}'),
  ('q:chou-2', 'chou', 'timing', '{"a":50,"b":100,"c":0}'),
  ('q:chou-3', 'chou', 'positioning', '{"a":50,"b":100,"c":0}'),
  ('q:chou-4', 'chou', 'farm', '{"a":0,"b":50,"c":100}'),
  ('q:saber-1', 'saber', 'combo', '{"a":0,"b":100,"c":50}'),
  ('q:saber-2', 'saber', 'timing', '{"a":100,"b":0,"c":50}'),
  ('q:saber-3', 'saber', 'positioning', '{"a":100,"b":50,"c":0}'),
  ('q:saber-4', 'saber', 'map', '{"a":50,"b":100,"c":0}'),
  ('q:gusion-1', 'gusion', 'combo', '{"a":0,"b":50,"c":100}'),
  ('q:gusion-2', 'gusion', 'timing', '{"a":0,"b":100,"c":50}'),
  ('q:gusion-3', 'gusion', 'positioning', '{"a":0,"b":50,"c":100}'),
  ('q:gusion-4', 'gusion', 'farm', '{"a":0,"b":50,"c":100}'),
  ('q:ling-1', 'ling', 'farm', '{"a":100,"b":0,"c":50}'),
  ('q:ling-2', 'ling', 'timing', '{"a":100,"b":0,"c":50}'),
  ('q:ling-3', 'ling', 'combo', '{"a":0,"b":50,"c":100}'),
  ('q:ling-4', 'ling', 'map', '{"a":50,"b":0,"c":100}'),
  ('q:eudora-1', 'eudora', 'combo', '{"a":0,"b":50,"c":100}'),
  ('q:eudora-2', 'eudora', 'positioning', '{"a":0,"b":100,"c":50}'),
  ('q:eudora-3', 'eudora', 'timing', '{"a":0,"b":50,"c":100}'),
  ('q:eudora-4', 'eudora', 'map', '{"a":100,"b":0,"c":50}'),
  ('q:angela-1', 'angela', 'combo', '{"a":50,"b":0,"c":100}'),
  ('q:angela-2', 'angela', 'timing', '{"a":0,"b":100,"c":50}'),
  ('q:angela-3', 'angela', 'map', '{"a":50,"b":0,"c":100}'),
  ('q:angela-4', 'angela', 'positioning', '{"a":50,"b":0,"c":100}'),
  ('q:miya-1', 'miya', 'positioning', '{"a":50,"b":0,"c":100}'),
  ('q:miya-2', 'miya', 'timing', '{"a":50,"b":0,"c":100}'),
  ('q:miya-3', 'miya', 'farm', '{"a":100,"b":0,"c":50}'),
  ('q:miya-4', 'miya', 'combo', '{"a":100,"b":0,"c":50}'),
  ('q:lesley-1', 'lesley', 'combo', '{"a":100,"b":50,"c":0}'),
  ('q:lesley-2', 'lesley', 'timing', '{"a":0,"b":50,"c":100}'),
  ('q:lesley-3', 'lesley', 'positioning', '{"a":0,"b":50,"c":100}'),
  ('q:lesley-4', 'lesley', 'map', '{"a":50,"b":0,"c":100}'),
  ('q:tank-1', null, 'positioning', '{"a":0,"b":50,"c":100}'),
  ('q:tank-2', null, 'timing', '{"a":0,"b":50,"c":100}'),
  ('q:tank-3', null, 'map', '{"a":0,"b":50,"c":100}'),
  ('q:tank-4', null, 'combo', '{"a":50,"b":100,"c":0}'),
  ('q:fighter-1', null, 'farm', '{"a":100,"b":50,"c":0}'),
  ('q:fighter-2', null, 'positioning', '{"a":0,"b":100,"c":50}'),
  ('q:fighter-3', null, 'timing', '{"a":0,"b":100,"c":50}'),
  ('q:fighter-4', null, 'map', '{"a":100,"b":0,"c":50}'),
  ('q:assassin-1', null, 'timing', '{"a":100,"b":0,"c":50}'),
  ('q:assassin-2', null, 'farm', '{"a":100,"b":0,"c":50}'),
  ('q:assassin-3', null, 'positioning', '{"a":0,"b":50,"c":100}'),
  ('q:assassin-4', null, 'combo', '{"a":100,"b":0,"c":50}'),
  ('q:mage-1', null, 'farm', '{"a":50,"b":100,"c":0}'),
  ('q:mage-2', null, 'positioning', '{"a":0,"b":100,"c":50}'),
  ('q:mage-3', null, 'timing', '{"a":50,"b":0,"c":100}'),
  ('q:mage-4', null, 'map', '{"a":50,"b":0,"c":100}'),
  ('q:marksman-1', null, 'positioning', '{"a":0,"b":100,"c":50}'),
  ('q:marksman-2', null, 'farm', '{"a":0,"b":50,"c":100}'),
  ('q:marksman-3', null, 'timing', '{"a":0,"b":50,"c":100}'),
  ('q:marksman-4', null, 'map', '{"a":50,"b":100,"c":0}'),
  ('q:support-1', null, 'positioning', '{"a":0,"b":100,"c":50}'),
  ('q:support-2', null, 'timing', '{"a":0,"b":50,"c":100}'),
  ('q:support-3', null, 'map', '{"a":100,"b":50,"c":0}'),
  ('q:support-4', null, 'combo', '{"a":50,"b":100,"c":0}')
on conflict (key) do update set hero_slug = excluded.hero_slug, focus = excluded.focus, grades = excluded.grades;
