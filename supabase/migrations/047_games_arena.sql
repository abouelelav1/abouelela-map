-- =====================================================================================
-- 047: Games arena (owner request 2026-12-25)
--
--   * arcade_games       What each game may pay a player per day. Admins change it without a release.
--   * arcade_rounds      The server starts a round, keeps its questions and clock, and works out the
--                        prize. The app sends answers, never an amount.
--   * arcade_daily       One wheel spin and one chest per player and day.
--   * arcade_wheel       The slices and their weights: the app shows the real chances from here.
--
-- Everything is free. Coins are never spent on a round or a spin, and no spin can be bought.
-- The pictures a player must recognise are on the phone, so a modified app could still answer for the
-- player. The daily limit per game is what bounds that, and Coins only buy looks.
-- =====================================================================================

create table public.arcade_games (
  slug text primary key check (slug in ('shadow', 'counter', 'reaction', 'memory')),
  coins_per_day integer not null check (coins_per_day between 0 and 1000),
  xp_per_day integer not null check (xp_per_day between 0 and 1000),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.arcade_games (slug, coins_per_day, xp_per_day) values
  ('shadow', 50, 40), ('counter', 50, 40), ('reaction', 80, 40), ('memory', 60, 40);
alter table public.arcade_games enable row level security;
create policy "arcade_games: public read" on public.arcade_games for select to anon, authenticated using (true);
create policy "arcade_games: admin update" on public.arcade_games for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke insert, update, delete, truncate on public.arcade_games from anon;
revoke insert, delete, truncate on public.arcade_games from authenticated;
create trigger audit_arcade_games after insert or update or delete on public.arcade_games for each row execute function public.audit_row_change('slug');

create table public.arcade_wheel (
  slot smallint primary key check (slot between 0 and 7),
  kind text not null check (kind in ('coins', 'xp', 'piece')),
  amount integer not null check (amount between 0 and 1000),
  weight integer not null check (weight between 1 and 1000),
  check ((kind = 'piece') = (amount = 0))
);
insert into public.arcade_wheel (slot, kind, amount, weight) values
  (0, 'coins', 20, 24), (1, 'xp', 30, 20), (2, 'coins', 40, 16), (3, 'xp', 60, 12),
  (4, 'coins', 30, 18), (5, 'piece', 0, 2), (6, 'coins', 100, 3), (7, 'xp', 100, 5);
alter table public.arcade_wheel enable row level security;
create policy "arcade_wheel: public read" on public.arcade_wheel for select to anon, authenticated using (true);
create policy "arcade_wheel: admin update" on public.arcade_wheel for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke insert, update, delete, truncate on public.arcade_wheel from anon;
revoke insert, delete, truncate on public.arcade_wheel from authenticated;
create trigger audit_arcade_wheel after insert or update or delete on public.arcade_wheel for each row execute function public.audit_row_change('slot');

create table public.arcade_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  game text not null references public.arcade_games (slug),
  payload jsonb not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  day date,
  score integer check (score between 0 and 100),
  -- Reaction: average of the five taps. Memory: time to clear the board.
  time_ms integer check (time_ms > 0),
  coins integer not null default 0 check (coins >= 0),
  xp integer not null default 0 check (xp >= 0),
  check ((finished_at is null) = (day is null) and (finished_at is null) = (score is null))
);
create index arcade_rounds_user_idx on public.arcade_rounds (user_id, day);
create index arcade_rounds_started_idx on public.arcade_rounds (user_id, started_at);
create index arcade_rounds_board_idx on public.arcade_rounds (game, finished_at desc, time_ms) where time_ms is not null;
alter table public.arcade_rounds enable row level security;
create policy "arcade_rounds: own or admin read" on public.arcade_rounds for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke all on public.arcade_rounds from anon;
revoke insert, update, delete, truncate on public.arcade_rounds from authenticated;

create table public.arcade_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('wheel', 'chest')),
  prize jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day, kind)
);
alter table public.arcade_daily enable row level security;
create policy "arcade_daily: own or admin read" on public.arcade_daily for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke all on public.arcade_daily from anon;
revoke insert, update, delete, truncate on public.arcade_daily from authenticated;

-- Helpers ------------------------------------------------------------------------------
create or replace function public._arcade_day()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Africa/Cairo')::date;
$$;
revoke all on function public._arcade_day() from public, anon, authenticated;

-- Signed in and not suspended. One player's requests wait for each other, so no limit can be passed twice.
create or replace function public._arcade_actor()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if public.is_user_suspended(v_me) then
    raise exception 'account suspended' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('arcade:' || v_me::text, 0));
  return v_me;
end;
$$;
revoke all on function public._arcade_actor() from public, anon, authenticated;

-- Extra XP for coming every day: 3 days in a row +10%, 7 days +20%.
create or replace function public._arcade_streak(p_user_id uuid, out days integer, out bonus integer)
language sql
stable
security definer
set search_path = ''
as $$
  select d, case when d >= 7 then 20 when d >= 3 then 10 else 0 end
  from (select coalesce((select s.current_streak from public.user_streaks s
                         where s.user_id = p_user_id and s.last_check_in >= public._arcade_day() - 2), 0) as d) x;
$$;
revoke all on function public._arcade_streak(uuid) from public, anon, authenticated;

-- A random piece the shop sells for Coins and the player does not own. Null when they own them all.
create or replace function public._arcade_piece(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.cosmetic_items;
begin
  select * into c from public.cosmetic_items i
    where i.is_active and i.deleted_at is null and i.price_coins is not null
      and not exists (select 1 from public.user_cosmetics u where u.user_id = p_user_id and u.cosmetic_id = i.id)
    order by random() limit 1;
  if c.id is null then
    return null;
  end if;
  insert into public.user_cosmetics (user_id, cosmetic_id, source) values (p_user_id, c.id, 'reward');
  return jsonb_build_object('kind', 'piece', 'amount', 0, 'slug', c.slug, 'type', c.type, 'name', jsonb_build_object('ar', c.name_ar, 'en', c.name_en));
end;
$$;
revoke all on function public._arcade_piece(uuid) from public, anon, authenticated;

create or replace function public._arcade_pay_daily(p_user_id uuid, p_kind text, p_prize jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prize jsonb := p_prize;
  v_amount integer;
begin
  if v_prize ->> 'kind' = 'piece' then
    -- Someone who already owns every piece gets Coins instead.
    v_prize := coalesce(public._arcade_piece(p_user_id), jsonb_build_object('kind', 'coins', 'amount', 150));
  end if;
  insert into public.arcade_daily (user_id, day, kind, prize) values (p_user_id, public._arcade_day(), p_kind, v_prize);
  v_amount := (v_prize ->> 'amount')::integer;
  if v_amount > 0 then
    perform public.apply_wallet_delta(p_user_id, 'reward',
      case when v_prize ->> 'kind' = 'coins' then v_amount else 0 end,
      case when v_prize ->> 'kind' = 'xp' then v_amount else 0 end,
      null, 'arcade:' || p_kind || ':' || public._arcade_day() || ':' || p_user_id::text, 'Arena ' || p_kind);
  end if;
  return v_prize;
end;
$$;
revoke all on function public._arcade_pay_daily(uuid, text, jsonb) from public, anon, authenticated;

-- Questions ----------------------------------------------------------------------------
-- 13 questions for a round of 10: the app skips a hero it has no picture for.
create or replace function public._arcade_questions(p_game text)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select case p_game
    when 'shadow' then (
      select jsonb_agg(jsonb_build_object('hero', h.slug, 'answer', h.slug, 'options', (
          select jsonb_agg(o.slug order by random()) from (
            select h.slug
            union all
            -- Same role first, so the choices are close.
            (select x.slug from public.official_heroes x where x.slug <> h.slug order by (x.roles && h.roles) desc, random() limit 3)
          ) o)))
      from (select slug, roles from public.official_heroes order by random() limit 13) h)
    when 'counter' then (
      select jsonb_agg(jsonb_build_object('hero', q.slug, 'answer', q.answer, 'delta', q.delta, 'options', (
          select jsonb_agg(o.slug order by random()) from (
            select q.answer as slug
            union all
            (select t ->> 'slug' from jsonb_array_elements(q.counters_top) t
             where t ->> 'slug' is not null and (t ->> 'delta')::numeric > 0 and t ->> 'slug' <> q.answer order by random() limit 2)
          ) o)))
      from (
        select s.slug, s.counters_top, b.e ->> 'slug' as answer, abs((b.e ->> 'delta')::numeric) as delta
        from public.official_hero_stats s
        cross join lateral (
          select e from jsonb_array_elements(s.counters_bottom) e
          where e ->> 'slug' is not null and (e ->> 'delta')::numeric < 0 order by random() limit 1) b
        where s.bigrank = 101 and s.window_days = 7
          and (select count(*) from jsonb_array_elements(s.counters_top) t
               where t ->> 'slug' is not null and (t ->> 'delta')::numeric > 0 and t ->> 'slug' <> b.e ->> 'slug') >= 2
        order by random() limit 13) q)
  end;
$$;
revoke all on function public._arcade_questions(text) from public, anon, authenticated;

create or replace function public.start_arcade_round(p_game text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._arcade_actor();
  v_payload jsonb;
  v_id uuid;
begin
  if not exists (select 1 from public.arcade_games where slug = p_game and is_active) then
    raise exception 'game not available' using errcode = 'no_data_found';
  end if;
  if (select count(*) from public.arcade_rounds where user_id = v_me and started_at > now() - interval '24 hours') >= 100 then
    raise exception 'daily round limit' using errcode = 'check_violation';
  end if;
  v_payload := case p_game
    when 'reaction' then jsonb_build_object('waits', (select jsonb_agg(1500 + floor(random() * 2500)::int) from generate_series(1, 5)))
    when 'memory' then jsonb_build_object('pairs', 8)
    else jsonb_build_object('questions', public._arcade_questions(p_game)) end;
  if p_game in ('shadow', 'counter') and coalesce(jsonb_array_length(nullif(v_payload -> 'questions', 'null'::jsonb)), 0) < 10 then
    raise exception 'game not available' using errcode = 'no_data_found';
  end if;
  -- Rounds left open since yesterday.
  delete from public.arcade_rounds where user_id = v_me and game = p_game and finished_at is null and started_at < now() - interval '24 hours';
  insert into public.arcade_rounds (user_id, game, payload) values (v_me, p_game, v_payload) returning id into v_id;
  return jsonb_build_object('id', v_id, 'payload', v_payload);
end;
$$;
revoke all on function public.start_arcade_round(text) from public, anon;
grant execute on function public.start_arcade_round(text) to authenticated;

-- p_result: {"answers": [{"i": 0, "a": "layla"}, …]} | {"times": [231, …]} | {"moves": 14}
create or replace function public.finish_arcade_round(p_round uuid, p_result jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._arcade_actor();
  r public.arcade_rounds;
  g public.arcade_games;
  v_elapsed integer;
  v_score integer := 0;
  v_time integer;
  v_n integer;
  v_coins integer;
  v_xp integer;
  v_bonus integer;
  v_day date := public._arcade_day();
begin
  select * into r from public.arcade_rounds where id = p_round and user_id = v_me;
  if r.id is null then
    raise exception 'round not found' using errcode = 'no_data_found';
  end if;
  if r.finished_at is not null then
    raise exception 'round already finished' using errcode = 'check_violation';
  end if;
  v_elapsed := floor(extract(epoch from clock_timestamp() - r.started_at) * 1000)::integer;
  if v_elapsed > 600000 then
    raise exception 'round expired' using errcode = 'check_violation';
  end if;
  select * into g from public.arcade_games where slug = r.game;

  if r.game in ('shadow', 'counter') then
    if jsonb_typeof(p_result -> 'answers') is distinct from 'array' or jsonb_array_length(p_result -> 'answers') not between 1 and 13 then
      raise exception 'bad result' using errcode = 'check_violation';
    end if;
    v_n := jsonb_array_length(p_result -> 'answers');
    -- Nobody reads and answers faster than this.
    if v_elapsed < v_n * 400 then
      raise exception 'too fast' using errcode = 'check_violation';
    end if;
    select 10 * least(10, count(distinct a.i)) into v_score
      from (select (x ->> 'i')::integer as i, x ->> 'a' as a from jsonb_array_elements(p_result -> 'answers') with ordinality t(x, n)
            where n <= 10 and x ->> 'i' ~ '^[0-9]{1,2}$') a
      where r.payload -> 'questions' -> a.i ->> 'answer' = a.a;
  elsif r.game = 'reaction' then
    if jsonb_typeof(p_result -> 'times') is distinct from 'array' or jsonb_array_length(p_result -> 'times') <> 5
       or exists (select 1 from jsonb_array_elements_text(p_result -> 'times') t where t !~ '^[0-9]{2,4}$' or t::integer < 100 or t::integer > 3000) then
      raise exception 'bad result' using errcode = 'check_violation';
    end if;
    select round(avg(t::integer))::integer, sum(t::integer)::integer into v_time, v_n from jsonb_array_elements_text(p_result -> 'times') t;
    if v_time < 140 or v_elapsed < v_n + (select sum(w::integer) from jsonb_array_elements_text(r.payload -> 'waits') w) then
      raise exception 'too fast' using errcode = 'check_violation';
    end if;
    v_score := case when v_time <= 260 then 100 when v_time <= 310 then 80 when v_time <= 370 then 60 when v_time <= 470 then 40 else 20 end;
  else
    if coalesce(p_result ->> 'moves', '') !~ '^[0-9]{1,3}$' or (p_result ->> 'moves')::integer < 8 then
      raise exception 'bad result' using errcode = 'check_violation';
    end if;
    -- The clock is the server's own.
    if v_elapsed < greatest(8000, (p_result ->> 'moves')::integer * 500) then
      raise exception 'too fast' using errcode = 'check_violation';
    end if;
    v_time := v_elapsed;
    v_score := case when v_time <= 45000 then 100 when v_time <= 60000 then 80 when v_time <= 90000 then 60 when v_time <= 150000 then 40 else 20 end;
  end if;

  -- The prize of this round, up to what is left of the game's day.
  select least(round(g.coins_per_day * v_score / 100.0)::integer, greatest(0, g.coins_per_day - coalesce(sum(x.coins), 0)::integer)),
         least(round(g.xp_per_day * v_score / 100.0)::integer, greatest(0, g.xp_per_day - coalesce(sum(x.xp), 0)::integer))
    into v_coins, v_xp
    from public.arcade_rounds x where x.user_id = v_me and x.game = r.game and x.day = v_day;
  v_bonus := ceil(v_xp * (select s.bonus from public._arcade_streak(v_me) s) / 100.0)::integer;

  update public.arcade_rounds set finished_at = now(), day = v_day, score = v_score, time_ms = v_time, coins = v_coins, xp = v_xp where id = r.id;
  if v_coins > 0 or v_xp > 0 then
    perform public.apply_wallet_delta(v_me, 'reward', v_coins, v_xp + v_bonus, null, 'arcade:round:' || r.id::text, 'Arena ' || r.game);
  end if;
  return jsonb_build_object('score', v_score, 'time_ms', v_time, 'coins', v_coins, 'xp', v_xp, 'bonus_xp', v_bonus);
end;
$$;
revoke all on function public.finish_arcade_round(uuid, jsonb) from public, anon;
grant execute on function public.finish_arcade_round(uuid, jsonb) to authenticated;

-- The arena screen in one call. Guests get the games without personal numbers.
create or replace function public.arcade_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id, public._arcade_day() as day)
  select jsonb_build_object(
    'games', (select jsonb_agg(jsonb_build_object('slug', g.slug, 'active', g.is_active, 'coins_max', g.coins_per_day, 'xp_max', g.xp_per_day,
        'coins', coalesce((select sum(r.coins) from public.arcade_rounds r where r.user_id = me.id and r.day = me.day and r.game = g.slug), 0),
        'best_ms', (select min(r.time_ms) from public.arcade_rounds r where r.user_id = me.id and r.game = g.slug)) order by g.slug) from public.arcade_games g),
    'wheel', (select jsonb_agg(jsonb_build_object('kind', w.kind, 'amount', w.amount, 'weight', w.weight) order by w.slot) from public.arcade_wheel w),
    'rounds', (select count(*) from public.arcade_rounds r where r.user_id = me.id and r.day = me.day and r.score > 0),
    'rounds_needed', 5,
    'spun', exists (select 1 from public.arcade_daily d where d.user_id = me.id and d.day = me.day and d.kind = 'wheel'),
    'chest_opened', exists (select 1 from public.arcade_daily d where d.user_id = me.id and d.day = me.day and d.kind = 'chest'),
    'streak', (select s.days from public._arcade_streak(me.id) s),
    'xp_bonus', (select s.bonus from public._arcade_streak(me.id) s))
  from me;
$$;
revoke all on function public.arcade_status() from public;
grant execute on function public.arcade_status() to anon, authenticated;

create or replace function public.spin_daily_wheel()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._arcade_actor();
  w public.arcade_wheel;
  v_pick double precision;
begin
  if exists (select 1 from public.arcade_daily where user_id = v_me and day = public._arcade_day() and kind = 'wheel') then
    raise exception 'already used today' using errcode = 'check_violation';
  end if;
  select random() * sum(weight) into v_pick from public.arcade_wheel;
  select (x.t).* into w from (select t, sum(t.weight) over (order by t.slot) as upto from public.arcade_wheel t) x
    where x.upto > v_pick order by x.upto limit 1;
  return jsonb_build_object('slot', w.slot, 'prize',
    public._arcade_pay_daily(v_me, 'wheel', jsonb_build_object('kind', w.kind, 'amount', w.amount)));
end;
$$;
revoke all on function public.spin_daily_wheel() from public, anon;
grant execute on function public.spin_daily_wheel() to authenticated;

-- Opens after five rounds with a score: 40–80 Coins, or a piece one time in twenty.
create or replace function public.open_daily_chest()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._arcade_actor();
begin
  if exists (select 1 from public.arcade_daily where user_id = v_me and day = public._arcade_day() and kind = 'chest') then
    raise exception 'already used today' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.arcade_rounds where user_id = v_me and day = public._arcade_day() and score > 0) < 5 then
    raise exception 'chest is locked' using errcode = 'check_violation';
  end if;
  return public._arcade_pay_daily(v_me, 'chest', case when random() < 0.05 then jsonb_build_object('kind', 'piece', 'amount', 0)
    else jsonb_build_object('kind', 'coins', 'amount', 40 + 5 * floor(random() * 9)::integer) end);
end;
$$;
revoke all on function public.open_daily_chest() from public, anon;
grant execute on function public.open_daily_chest() to authenticated;

-- Best time of the last 7 days, one row per player.
create or replace function public.get_arcade_leaderboard(p_game text, p_limit integer default 20)
returns table (rank bigint, player_number bigint, display_name text, avatar_path text, time_ms integer, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select rank() over (order by b.best), p.player_number, p.display_name, p.avatar_url, b.best, coalesce(p.id = (select auth.uid()), false)
  from (select r.user_id, min(r.time_ms) as best from public.arcade_rounds r
        where r.game = p_game and r.time_ms is not null and r.finished_at > now() - interval '7 days' group by r.user_id) b
  join public.profiles p on p.id = b.user_id
  where p.show_on_leaderboard and p.profile_visibility <> 'private' and not public.is_user_suspended(p.id) and not public.is_blocked_with(p.id)
  order by b.best, p.player_number
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
revoke all on function public.get_arcade_leaderboard(text, integer) from public;
grant execute on function public.get_arcade_leaderboard(text, integer) to anon, authenticated;

-- What the arena gave out in the last 7 days, for the admin page.
create or replace function public.admin_arcade_stats()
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
    'games', (select coalesce(jsonb_object_agg(x.game, to_jsonb(x) - 'game'), '{}'::jsonb) from (
      select r.game, count(*) as rounds, count(distinct r.user_id) as players, sum(r.coins) as coins, round(avg(r.score)) as score
      from public.arcade_rounds r where r.day >= v_from group by r.game) x),
    'players', (select count(distinct user_id) from public.arcade_rounds where day >= v_from),
    'spins', (select count(*) from public.arcade_daily where kind = 'wheel' and day >= v_from),
    'chests', (select count(*) from public.arcade_daily where kind = 'chest' and day >= v_from),
    'pieces', (select count(*) from public.arcade_daily where prize ->> 'kind' = 'piece' and day >= v_from));
end;
$$;
revoke all on function public.admin_arcade_stats() from public, anon;
grant execute on function public.admin_arcade_stats() to authenticated;

do $cron$
begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.schedule('arcade-purge', '50 3 * * *',
      'delete from public.arcade_rounds where started_at < now() - interval ''90 days'' or (finished_at is null and started_at < now() - interval ''1 day'')');
  end if;
end;
$cron$;
