-- =====================================================================================
-- 053: Questions for every hero, and two more arena games (owner request 2026-12-25)
--
--   * coach_items        Two questions for each of the 124 heroes who had none. Written short:
--                        "hero:focus+grades of a, b, c:…", focus c combo, t timing, m map, f farm,
--                        p positioning; grade 2 = 100, 1 = 50, 0 = 0. Same data as coach-questions.json.
--   * skill              Whose skill is this? Ten heroes, one skill each.
--   * item               Which item has this passive? Instead of "guess the voice", which needs sound files.
--                        The texts are on the phone (item-passives.json and mlbb-seed.json).
-- Both games pay like the others: the server makes the round, checks the answers and keeps the day's limit.
-- =====================================================================================
insert into public.coach_items (key, hero_slug, focus, grades)
select 'q:' || h.hero || '-' || q.n, h.hero,
  case left(q.code, 1) when 'c' then 'combo' when 't' then 'timing' when 'm' then 'map' when 'f' then 'farm' else 'positioning' end,
  jsonb_build_object('a', substr(q.code, 2, 1)::int * 50, 'b', substr(q.code, 3, 1)::int * 50, 'c', substr(q.code, 4, 1)::int * 50)
from regexp_split_to_table(trim($q$
  balmond:t012:f021 kagura:c102:t210 layla:p102:t012 rafaela:t012:p201 estes:p021:t210 aamon:c102:t201 akai:p201:t021 aldous:f201:m201 alice:c210:f102
  alpha:c201:t021 alucard:c120:t012 argus:t021:c102 arlott:p210:c012 atlas:t210:p210 aulus:t210:f120 aurora:c120:t021 badang:p102:c102 bane:m012:c021
  barats:t012:f210 baxia:t201:c201 beatrix:p210:t210 belerick:p120:t012 benedetta:t210:c021 brody:c102:p102 bruno:c102:t120 carmilla:t210:p120
  cecilion:f120:p021 change:p201:t102 chip:m210:t021 cici:p102:c120 claude:c120:f120 clint:c102:t102 cyclops:c012:t120 diggie:t201:m102
  dyrroth:c012:t210 edith:c120:t021 esmeralda:t012:p012 fanny:f012:c012 faramis:t120:p021 floryn:m120:t210 fredrinn:c210:t210 freya:c210:t201
  gatotkaca:p201:t120 gloo:c120:t201 gord:c201:p201 granger:c012:f210 grock:p210:c201 guinevere:c210:t120 hanabi:t102:p012 hanzo:f201:p012
  harith:c120:t120 harley:c201:t102 hayabusa:c120:t201 helcurt:t120:c210 hilda:p120:c201 hirara:c210:t012 hylos:c120:f021 irithel:p012:t201
  ixia:t012:c120 jawhead:c012:t120 johnson:m210:c102 joy:c120:t210 julian:c120:t210 kadita:c012:t021 kaja:p102:t012 kalea:c012:p210 karina:t021:c120
  karrie:p201:c102 khaleed:m210:t012 khufra:t120:p021 kimmy:p210:c021 lancelot:c210:t201 lapu-lapu:t201:c012 leomord:m210:f201 lolita:t021:c102
  lukas:c210:t102 lunox:t021:c102 luo-yi:m021:c012 lylia:t021:c102 marcel:t012:p021 martis:t021:c102 masha:m012:t102 mathilda:t012:c021
  melissa:p102:c012 minotaur:t201:p102 minsitthar:t102:c012 moskov:p120:c120 nana:t102:c012 natalia:p210:t102 natan:c210:p012 nolan:c102:t120
  novaria:p120:c210 obsidia:f012:t201 odette:t102:c102 paquito:c021:t201 pharsa:p021:c102 phoveus:t102:c102 popol-and-kupa:t210:m201 roger:c210:t201
  ruby:p210:c120 selena:c201:m201 silvanna:t210:c120 sora:c021:t021 sun:m021:c021 suyou:c120:t120 terizla:c210:p210 thamuz:c021:t120 uranus:t120:p012
  vale:c021:m120 valentina:t102:c120 valir:t210:p201 vexana:c102:p201 wanwan:t102:c120 x-borg:p012:t021 xavier:c021:m012 yi-sun-shin:c021:m102
  yin:t021:p201 yu-zhong:t102:c210 yve:p210:c210 zetian:m201:c021 zhask:p012:c120 zhuxin:c021:f210 zilong:c102:m210 dori:p021:t201
$q$, E' \n'), '\s+') as row(line)
cross join lateral (select split_part(row.line, ':', 1) as hero) h
cross join lateral (values (1, split_part(row.line, ':', 2)), (2, split_part(row.line, ':', 3))) as q(n, code)
on conflict (key) do update set hero_slug = excluded.hero_slug, focus = excluded.focus, grades = excluded.grades;

alter table public.arcade_games drop constraint arcade_games_slug_check;
alter table public.arcade_games add constraint arcade_games_slug_check check (slug in ('shadow', 'counter', 'reaction', 'memory', 'skill', 'item'));
insert into public.arcade_games (slug, coins_per_day, xp_per_day) values ('skill', 30, 30), ('item', 30, 30) on conflict (slug) do nothing;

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
    when 'skill' then (
      -- A hero and one of his skills; the app skips a skill it has no picture for.
      select jsonb_agg(jsonb_build_object('skill', h.slug || '-' || h.slot, 'answer', h.slug, 'options', (
          select jsonb_agg(o.slug order by random()) from (
            select h.slug
            union all
            (select x.slug from public.official_heroes x where x.slug <> h.slug order by (x.roles && h.roles) desc, random() limit 3)
          ) o)))
      from (select slug, roles, (array['passive', 's1', 's2', 'ultimate'])[1 + floor(random() * 4)::int] as slot
            from public.official_heroes order by random() limit 13) h)
    when 'item' then (
      with p (slug, category) as (values
      ('blade-of-despair', 'attack'), ('berserkers-fury', 'attack'), ('windtalker', 'attack'), ('sea-halberd', 'attack'), ('endless-battle', 'attack'),
      ('malefic-roar', 'attack'), ('holy-crystal', 'magic'), ('lightning-truncheon', 'magic'), ('genius-wand', 'magic'), ('enchanted-talisman', 'magic'),
      ('dominance-ice', 'defense'), ('antique-cuirass', 'defense'), ('athenas-shield', 'defense'), ('immortality', 'defense'), ('oracle', 'defense'),
      ('tough-boots', 'movement'), ('ice-retribution', 'jungle'), ('conceal', 'roam'), ('blade-armor', 'defense'), ('blade-of-the-heptaseas', 'attack'),
      ('blood-wings', 'magic'), ('brute-force-breastplate', 'defense'), ('chastise-pauldron', 'defense'), ('clock-of-destiny', 'magic'),
      ('corrosion-scythe', 'attack'), ('cursed-helmet', 'defense'), ('demon-boots', 'movement'), ('demon-hunter-sword', 'attack'), ('dire-hit', 'roam'),
      ('divine-glaive', 'magic'), ('elegant-gem', 'magic'), ('encourage', 'roam'), ('favor', 'roam'), ('feather-of-heaven', 'magic'), ('flame-retribution',
      'jungle'), ('flask-of-the-oasis', 'magic'), ('fleeting-time', 'attack'), ('glowing-wand', 'magic'), ('golden-staff', 'attack'), ('great-dragon-spear',
      'attack'), ('guardian-helmet', 'defense'), ('haass-claws', 'attack'), ('hunter-strike', 'attack'), ('ice-queen-wand', 'magic'), ('queens-wings',
      'defense'), ('radiant-armor', 'defense'), ('rapid-boots', 'movement'), ('sky-piercer', 'attack'), ('starlium-scythe', 'magic'), ('thunder-belt',
      'defense'), ('war-axe', 'attack'), ('warrior-boots', 'movement'), ('wind-of-nature', 'attack'), ('winter-crown', 'attack'), ('wishing-lantern',
      'magic'))
      select jsonb_agg(jsonb_build_object('item', i.slug, 'answer', i.slug, 'options', (
          select jsonb_agg(o.slug order by random()) from (
            select i.slug
            union all
            -- Same kind first, so the choices are close.
            (select x.slug from p x where x.slug <> i.slug order by (x.category = i.category) desc, random() limit 3)
          ) o)))
      from (select * from p order by random() limit 13) i)
  end;
$$;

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
  if p_game in ('shadow', 'counter', 'skill', 'item') and coalesce(jsonb_array_length(nullif(v_payload -> 'questions', 'null'::jsonb)), 0) < 10 then
    raise exception 'game not available' using errcode = 'no_data_found';
  end if;
  -- Rounds left open since yesterday.
  delete from public.arcade_rounds where user_id = v_me and game = p_game and finished_at is null and started_at < now() - interval '24 hours';
  insert into public.arcade_rounds (user_id, game, payload) values (v_me, p_game, v_payload) returning id into v_id;
  return jsonb_build_object('id', v_id, 'payload', v_payload);
end;
$$;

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

  if r.game in ('shadow', 'counter', 'skill', 'item') then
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
