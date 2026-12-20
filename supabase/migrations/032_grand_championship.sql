-- =====================================================================================
-- 032: Grand Championship format (owner decision 2026-12-20) — 5v5 teams with 2 substitutes,
--      a round-robin group stage (best of 3, a match win = 1 point), then a single-elimination
--      playoff bracket (upper bracket → semifinals → grand final). Admin-controlled.
--
--   tournaments.format      'single_elimination' (unchanged) | 'groups_playoffs'
--   group_count             number of groups (1–8), advance_per_group (1–4), points_per_win (1)
--   registrations           substitutes uuid[] (≤ 2), group_label 'A'..'H'
--   matches                 stage 'group' | 'playoff', group_label
--
--   generate_group_stage()  admin: closes registration, snake-seeds teams into groups and creates
--                           every round-robin match (circle method), all ready to play.
--   get_group_standings()   public: played / wins / losses / points / game difference per team.
--   generate_playoffs()     admin: takes the top teams of each group (points, then game diff,
--                           then head-to-head wins) and builds the cross-seeded bracket.
--   admin_set_match_time()  admin: schedule (or reschedule) any open match.
--   swap_substitute()       captain (or admin): swap a starter with a substitute between matches.
-- =====================================================================================

alter table public.tournaments drop constraint if exists tournaments_format_check;
alter table public.tournaments add constraint tournaments_format_check check (format in ('single_elimination', 'groups_playoffs'));
alter table public.tournaments
  add column if not exists group_count smallint not null default 2,
  add column if not exists advance_per_group smallint not null default 2,
  add column if not exists points_per_win smallint not null default 1;
alter table public.tournaments drop constraint if exists tournaments_groups_check;
alter table public.tournaments add constraint tournaments_groups_check
  check (group_count between 1 and 8 and advance_per_group between 1 and 4 and points_per_win between 1 and 3);

alter table public.tournament_registrations
  add column if not exists substitutes uuid[] not null default '{}',
  add column if not exists group_label text;
alter table public.tournament_registrations drop constraint if exists tournament_registrations_subs_check;
alter table public.tournament_registrations add constraint tournament_registrations_subs_check
  check (cardinality(substitutes) <= 2 and (group_label is null or group_label ~ '^[A-H]$'));

alter table public.tournament_matches
  add column if not exists stage text not null default 'playoff',
  add column if not exists group_label text;
alter table public.tournament_matches drop constraint if exists tournament_matches_stage_check;
alter table public.tournament_matches add constraint tournament_matches_stage_check
  check (stage in ('group', 'playoff') and (group_label is null or group_label ~ '^[A-H]$'));
alter table public.tournament_matches drop constraint if exists tournament_matches_tournament_id_round_position_key;
drop index if exists public.tournament_matches_stage_round_position_idx;
create unique index tournament_matches_stage_round_position_idx
  on public.tournament_matches (tournament_id, stage, coalesce(group_label, ''), round, position);

-- Registration now also locks up to 2 verified substitutes for team events.
create or replace function public.register_for_tournament(p_tournament_id uuid, p_team_id uuid default null)
returns public.tournament_registrations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_t public.tournaments;
  v_roster uuid[];
  v_subs uuid[] := '{}';
  v_unverified integer;
  v_reg public.tournament_registrations;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  select * into v_t from public.tournaments where id = p_tournament_id and deleted_at is null for update;
  if v_t.id is null then
    raise exception 'tournament not found' using errcode = 'no_data_found';
  end if;
  if v_t.status <> 'registration' or now() < v_t.registration_opens_at or now() >= v_t.registration_closes_at then
    raise exception 'registration is closed' using errcode = 'check_violation';
  end if;
  if not public.has_active_verification(v_user) then
    raise exception 'active seasonal verification required' using errcode = 'insufficient_privilege';
  end if;

  if v_t.team_size = 1 then
    if p_team_id is not null then
      raise exception 'this is a solo tournament' using errcode = 'check_violation';
    end if;
    v_roster := array[v_user];
  else
    if p_team_id is null or not public.is_team_captain(p_team_id, v_user) then
      raise exception 'only a team captain can register a team' using errcode = 'insufficient_privilege';
    end if;
    select array_agg(m.user_id order by (m.member_role = 'captain') desc, m.joined_at)
      into v_roster
      from public.team_members m
      where m.team_id = p_team_id and m.member_role <> 'substitute';
    if coalesce(cardinality(v_roster), 0) < v_t.team_size then
      raise exception 'team needs % main players', v_t.team_size using errcode = 'check_violation';
    end if;
    -- Extra main players beyond the line-up become substitutes first, then the substitute members.
    select coalesce(array_agg(u order by o), '{}') into v_subs
      from (
        select u, o from unnest(v_roster[v_t.team_size + 1:]) with ordinality as x(u, o)
        union all
        select m.user_id, 100 + row_number() over (order by m.joined_at)
          from public.team_members m where m.team_id = p_team_id and m.member_role = 'substitute'
      ) s
      where public.has_active_verification(u);
    v_subs := v_subs[1:2];
    v_roster := v_roster[1:v_t.team_size];
    select count(*) into v_unverified from unnest(v_roster) u(id) where not public.has_active_verification(u.id);
    if v_unverified > 0 then
      raise exception '% roster player(s) need an active seasonal verification', v_unverified using errcode = 'insufficient_privilege';
    end if;
  end if;

  if exists (
    select 1 from public.tournament_registrations r
    where r.tournament_id = p_tournament_id and r.status in ('pending_payment', 'registered')
      and (r.roster || r.substitutes) && (v_roster || v_subs)
  ) then
    raise exception 'a player is already registered in this tournament' using errcode = 'unique_violation';
  end if;
  if (
    select count(*) from public.tournament_registrations r
    where r.tournament_id = p_tournament_id and r.status in ('pending_payment', 'registered')
  ) >= v_t.max_participants then
    raise exception 'tournament is full' using errcode = 'check_violation';
  end if;

  insert into public.tournament_registrations (tournament_id, user_id, team_id, roster, substitutes, status)
  values (
    p_tournament_id, v_user, p_team_id, v_roster, v_subs,
    case when v_t.entry_fee_egp > 0 then 'pending_payment' else 'registered' end
  )
  on conflict (tournament_id, user_id) do update
    set team_id = excluded.team_id, roster = excluded.roster, substitutes = excluded.substitutes, status = excluded.status, updated_at = now()
    where public.tournament_registrations.status = 'withdrawn'
  returning * into v_reg;
  if v_reg.id is null then
    raise exception 'already registered' using errcode = 'unique_violation';
  end if;
  return v_reg;
end;
$$;

-- Group matches never advance anyone.
create or replace function public.advance_match_winner(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.tournament_matches;
  v_next public.tournament_matches;
  v_withdrawn uuid;
begin
  select * into v_m from public.tournament_matches where id = p_match_id;
  if v_m.status <> 'completed' or v_m.winner_id is null then
    raise exception 'match is not completed' using errcode = 'check_violation';
  end if;
  if v_m.stage = 'group' then
    return;
  end if;
  if v_m.next_match_id is null then
    update public.tournaments set status = 'completed', winner_registration_id = v_m.winner_id where id = v_m.tournament_id;
    return;
  end if;
  if v_m.next_slot = 'a' then
    update public.tournament_matches set participant_a = v_m.winner_id where id = v_m.next_match_id returning * into v_next;
  else
    update public.tournament_matches set participant_b = v_m.winner_id where id = v_m.next_match_id returning * into v_next;
  end if;
  if v_next.participant_a is not null and v_next.participant_b is not null and v_next.status = 'pending' then
    select r.id into v_withdrawn from public.tournament_registrations r
      where r.id in (v_next.participant_a, v_next.participant_b) and r.status in ('withdrawn', 'disqualified')
      limit 1;
    update public.tournament_matches set status = 'ready' where id = v_next.id;
    if v_withdrawn is not null then
      perform public._forfeit_match(v_next.id, case when v_next.participant_a = v_withdrawn then v_next.participant_b else v_next.participant_a end, 'withdrawn');
    end if;
  end if;
end;
$$;
revoke all on function public.advance_match_winner(uuid) from public, anon, authenticated;

-- Single-elimination bracket from an ordered list (index 1 = top seed); byes go to top seeds.
create or replace function public._build_playoff_bracket(p_tournament_id uuid, p_parts uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer := coalesce(cardinality(p_parts), 0);
  v_size integer := 1;
  v_rounds integer := 0;
  v_order integer[] := array[1];
  v_next_order integer[];
  v_len integer := 1;
  v_x integer;
  v_r integer;
  v_p integer;
  v_next uuid;
  v_a uuid;
  v_b uuid;
  v_match uuid;
begin
  if v_n < 2 then
    raise exception 'at least 2 teams are needed for the playoffs' using errcode = 'check_violation';
  end if;
  while v_size < v_n loop
    v_size := v_size * 2;
    v_rounds := v_rounds + 1;
  end loop;
  while v_len < v_size loop
    v_next_order := '{}';
    foreach v_x in array v_order loop
      v_next_order := v_next_order || v_x || (2 * v_len + 1 - v_x);
    end loop;
    v_order := v_next_order;
    v_len := v_len * 2;
  end loop;
  for v_r in reverse v_rounds..1 loop
    for v_p in 0..(v_size / (2 ^ v_r)::integer) - 1 loop
      v_next := null;
      if v_r < v_rounds then
        select id into v_next from public.tournament_matches
          where tournament_id = p_tournament_id and stage = 'playoff' and round = v_r + 1 and position = v_p / 2;
      end if;
      insert into public.tournament_matches (tournament_id, stage, round, position, next_match_id, next_slot)
      values (p_tournament_id, 'playoff', v_r, v_p, v_next, case when v_next is null then null when v_p % 2 = 0 then 'a' else 'b' end);
    end loop;
  end loop;
  for v_p in 0..(v_size / 2) - 1 loop
    v_a := case when v_order[2 * v_p + 1] <= v_n then p_parts[v_order[2 * v_p + 1]] end;
    v_b := case when v_order[2 * v_p + 2] <= v_n then p_parts[v_order[2 * v_p + 2]] end;
    update public.tournament_matches
      set participant_a = v_a, participant_b = v_b,
          status = case when v_a is not null and v_b is not null then 'ready' else 'completed' end,
          is_bye = (v_a is null or v_b is null),
          winner_id = case when v_a is null then v_b when v_b is null then v_a end
      where tournament_id = p_tournament_id and stage = 'playoff' and round = 1 and position = v_p
      returning id into v_match;
    if v_a is null or v_b is null then
      perform public.advance_match_winner(v_match);
    end if;
  end loop;
  return v_size - 1;
end;
$$;
revoke all on function public._build_playoff_bracket(uuid, uuid[]) from public, anon, authenticated;

create or replace function public.generate_group_stage(p_tournament_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tournaments;
  v_parts uuid[];
  v_n integer;
  v_groups integer;
  v_i integer;
  v_g integer;
  v_label text;
  v_members uuid[];
  v_m integer;
  v_rounds integer;
  v_r integer;
  v_k integer;
  v_a uuid;
  v_b uuid;
  v_pos integer;
  v_count integer := 0;
  v_circle uuid[];
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_t from public.tournaments where id = p_tournament_id and deleted_at is null for update;
  if v_t.id is null or v_t.status <> 'registration' or v_t.format <> 'groups_playoffs' then
    raise exception 'tournament must be a groups + playoffs event in registration' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.tournament_matches where tournament_id = p_tournament_id) then
    raise exception 'stage already generated' using errcode = 'unique_violation';
  end if;
  select array_agg(r.id order by r.seed nulls last, r.created_at, r.id) into v_parts
    from public.tournament_registrations r where r.tournament_id = p_tournament_id and r.status = 'registered';
  v_n := coalesce(cardinality(v_parts), 0);
  v_groups := least(v_t.group_count, greatest(1, v_n / 2));
  if v_n < 2 * v_groups or v_n < 3 then
    raise exception 'not enough teams for % group(s)', v_t.group_count using errcode = 'check_violation';
  end if;

  -- Snake seeding: 1→A, 2→B, …, then back.
  for v_i in 1..v_n loop
    v_g := ((v_i - 1) / v_groups);
    v_g := case when v_g % 2 = 0 then (v_i - 1) % v_groups else v_groups - 1 - (v_i - 1) % v_groups end;
    update public.tournament_registrations set group_label = chr(65 + v_g) where id = v_parts[v_i];
  end loop;

  for v_g in 0..v_groups - 1 loop
    v_label := chr(65 + v_g);
    select array_agg(r.id order by r.seed nulls last, r.created_at, r.id) into v_members
      from public.tournament_registrations r where r.tournament_id = p_tournament_id and r.group_label = v_label and r.status = 'registered';
    v_m := cardinality(v_members);
    -- Circle method; an odd group gets a null "bye" slot.
    v_circle := v_members;
    if v_m % 2 = 1 then
      v_circle := v_circle || array[null::uuid];
    end if;
    v_rounds := cardinality(v_circle) - 1;
    for v_r in 1..v_rounds loop
      v_pos := 0;
      for v_k in 1..cardinality(v_circle) / 2 loop
        v_a := v_circle[v_k];
        v_b := v_circle[cardinality(v_circle) + 1 - v_k];
        if v_a is not null and v_b is not null then
          insert into public.tournament_matches (tournament_id, stage, group_label, round, position, participant_a, participant_b, status)
          values (p_tournament_id, 'group', v_label, v_r, v_pos, v_a, v_b, 'ready');
          v_pos := v_pos + 1;
          v_count := v_count + 1;
        end if;
      end loop;
      -- Rotate everyone but the first.
      v_circle := array[v_circle[1]] || array[v_circle[cardinality(v_circle)]] || v_circle[2:cardinality(v_circle) - 1];
    end loop;
  end loop;

  update public.tournaments set status = 'in_progress' where id = p_tournament_id;
  return v_count;
end;
$$;
revoke all on function public.generate_group_stage(uuid) from public, anon;
grant execute on function public.generate_group_stage(uuid) to authenticated;

create or replace function public.get_group_standings(p_tournament_id uuid)
returns table (group_label text, registration_id uuid, label text, played integer, wins integer, losses integer, points integer, game_diff integer, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  with t as (select points_per_win from public.tournaments where id = p_tournament_id),
  teams as (
    select r.id, r.group_label, coalesce(tm.name, p.display_name, 'Team') as label
    from public.tournament_registrations r
    left join public.teams tm on tm.id = r.team_id
    left join public.profiles p on p.id = r.user_id
    where r.tournament_id = p_tournament_id and r.group_label is not null and r.status in ('registered', 'withdrawn', 'disqualified')
  ),
  res as (
    select m.participant_a as reg, (m.winner_id = m.participant_a) as won, coalesce(m.score_a, 0) - coalesce(m.score_b, 0) as gd
      from public.tournament_matches m where m.tournament_id = p_tournament_id and m.stage = 'group' and m.status = 'completed'
    union all
    select m.participant_b, (m.winner_id = m.participant_b), coalesce(m.score_b, 0) - coalesce(m.score_a, 0)
      from public.tournament_matches m where m.tournament_id = p_tournament_id and m.stage = 'group' and m.status = 'completed'
  ),
  agg as (
    select tm.group_label, tm.id, tm.label,
      count(res.reg)::int as played,
      count(*) filter (where res.won)::int as wins,
      count(*) filter (where res.won is false)::int as losses,
      (count(*) filter (where res.won) * (select points_per_win from t))::int as points,
      coalesce(sum(res.gd), 0)::int as game_diff
    from teams tm left join res on res.reg = tm.id
    group by tm.group_label, tm.id, tm.label
  )
  select group_label, id, label, played, wins, losses, points, game_diff,
    (rank() over (partition by group_label order by points desc, game_diff desc, wins desc, label))::int
  from agg
  order by group_label, 9;
$$;
revoke all on function public.get_group_standings(uuid) from public;
grant execute on function public.get_group_standings(uuid) to anon, authenticated;

create or replace function public.generate_playoffs(p_tournament_id uuid, p_force boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tournaments;
  v_firsts uuid[];
  v_rest uuid[];
  v_parts uuid[];
  v_k integer;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_t from public.tournaments where id = p_tournament_id for update;
  if v_t.id is null or v_t.format <> 'groups_playoffs' or v_t.status <> 'in_progress' then
    raise exception 'the group stage must be running' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.tournament_matches where tournament_id = p_tournament_id and stage = 'playoff') then
    raise exception 'playoffs already generated' using errcode = 'unique_violation';
  end if;
  if not p_force and exists (select 1 from public.tournament_matches where tournament_id = p_tournament_id and stage = 'group' and status <> 'completed') then
    raise exception 'group matches are still open' using errcode = 'check_violation', hint = 'groups_open';
  end if;
  -- Seeds: group winners (A1, B1, …), then runners-up (A2, B2, …). With the standard 1-vs-last
  -- pairing this puts A1 against the last runner-up, so group mates meet as late as possible.
  v_parts := '{}';
  for v_k in 1..v_t.advance_per_group loop
    select array_agg(s.registration_id order by s.group_label)
      into v_rest
      from public.get_group_standings(p_tournament_id) s
      join public.tournament_registrations r on r.id = s.registration_id and r.status = 'registered'
      where s.rank = v_k;
    v_parts := v_parts || coalesce(v_rest, '{}');
  end loop;
  return public._build_playoff_bracket(p_tournament_id, v_parts);
end;
$$;
revoke all on function public.generate_playoffs(uuid, boolean) from public, anon;
grant execute on function public.generate_playoffs(uuid, boolean) to authenticated;

create or replace function public.admin_set_match_time(p_match_id uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.tournament_matches;
begin
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  if v_m.id is null or not public.is_tournament_referee(v_m.tournament_id) then
    raise exception 'admins or this tournament''s referees only' using errcode = 'insufficient_privilege';
  end if;
  if v_m.status = 'completed' then
    raise exception 'match is finished' using errcode = 'check_violation';
  end if;
  update public.tournament_matches
    set scheduled_at = p_at, check_in_a_at = null, check_in_b_at = null, needs_referee = false, updated_at = now()
    where id = p_match_id;
  perform public._match_notify(v_m.participant_a, v_m, 'معاد ماتشك اتحدد/اتغير. افتح البطولة.', 'Your match time was set. Open the tournament.')
    where v_m.participant_a is not null;
  perform public._match_notify(v_m.participant_b, v_m, 'معاد ماتشك اتحدد/اتغير. افتح البطولة.', 'Your match time was set. Open the tournament.')
    where v_m.participant_b is not null;
end;
$$;
revoke all on function public.admin_set_match_time(uuid, timestamptz) from public, anon;
grant execute on function public.admin_set_match_time(uuid, timestamptz) to authenticated;

-- Swap a starter with a substitute. Not while that team has a match in progress.
create or replace function public.swap_substitute(p_registration_id uuid, p_starter uuid, p_substitute uuid)
returns public.tournament_registrations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg public.tournament_registrations;
begin
  select * into v_reg from public.tournament_registrations where id = p_registration_id for update;
  if v_reg.id is null then
    raise exception 'registration not found' using errcode = 'no_data_found';
  end if;
  if v_reg.user_id is distinct from (select auth.uid()) and not public.is_tournament_referee(v_reg.tournament_id) then
    raise exception 'only the captain or an admin can change the line-up' using errcode = 'insufficient_privilege';
  end if;
  if not (p_starter = any(v_reg.roster)) or not (p_substitute = any(v_reg.substitutes)) then
    raise exception 'pick a starter and a substitute from this team' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.tournament_matches m where (m.participant_a = v_reg.id or m.participant_b = v_reg.id)
      and m.status in ('awaiting_confirmation', 'disputed')) then
    raise exception 'finish the current match first' using errcode = 'check_violation';
  end if;
  update public.tournament_registrations
    set roster = array_replace(roster, p_starter, p_substitute),
        substitutes = array_replace(substitutes, p_substitute, p_starter),
        updated_at = now()
    where id = p_registration_id
    returning * into v_reg;
  return v_reg;
end;
$$;
revoke all on function public.swap_substitute(uuid, uuid, uuid) from public, anon;
grant execute on function public.swap_substitute(uuid, uuid, uuid) to authenticated;

-- The single-elimination generator keeps working for 'single_elimination' events only.
create or replace function public.generate_tournament_bracket(p_tournament_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tournaments;
  v_parts uuid[];
  v_made integer;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_t from public.tournaments where id = p_tournament_id and deleted_at is null for update;
  if v_t.id is null or v_t.status <> 'registration' then
    raise exception 'tournament must be in registration' using errcode = 'check_violation';
  end if;
  if v_t.format = 'groups_playoffs' then
    raise exception 'use generate_group_stage for a groups + playoffs event' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.tournament_matches where tournament_id = p_tournament_id) then
    raise exception 'bracket already generated' using errcode = 'unique_violation';
  end if;
  select array_agg(r.id order by r.seed nulls last, r.created_at, r.id) into v_parts
    from public.tournament_registrations r
    where r.tournament_id = p_tournament_id and r.status = 'registered';
  if coalesce(cardinality(v_parts), 0) < 2 then
    raise exception 'at least 2 registered participants are needed' using errcode = 'check_violation';
  end if;
  update public.tournaments set status = 'in_progress' where id = p_tournament_id;
  v_made := public._build_playoff_bracket(p_tournament_id, v_parts);
  return v_made;
end;
$$;
