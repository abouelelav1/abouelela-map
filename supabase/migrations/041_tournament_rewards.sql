-- =====================================================================================
-- 041: Tournament rewards and sponsors (ROADMAP 3.5)
--
--   * tournament_rewards  Coins / XP for places 1, 2 and 3 (3 = both semi-final losers), per player.
--   * Sponsor name, logo and link on the tournament.
--   * A super admin pays the rewards once the result stands. It is not automatic: a finished final can
--     still be under dispute. Every payment has a reference, so paying twice changes nothing.
-- =====================================================================================
alter table public.tournaments
  add column sponsor_name text check (sponsor_name is null or char_length(btrim(sponsor_name)) between 2 and 60),
  add column sponsor_logo_url text check (sponsor_logo_url is null or (sponsor_logo_url ~ '^https://' and char_length(sponsor_logo_url) <= 300)),
  add column sponsor_url text check (sponsor_url is null or (sponsor_url ~ '^https://' and char_length(sponsor_url) <= 300)),
  add column rewards_paid_at timestamptz,
  add constraint tournaments_sponsor_named check (sponsor_name is not null or (sponsor_logo_url is null and sponsor_url is null));

create table public.tournament_rewards (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  place smallint not null check (place between 1 and 3),
  coins integer not null default 0 check (coins between 0 and 5000),
  xp integer not null default 0 check (xp between 0 and 10000),
  primary key (tournament_id, place),
  check (coins + xp > 0)
);
alter table public.tournament_rewards enable row level security;
create policy "tournament_rewards: public read" on public.tournament_rewards for select to anon, authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and ((t.status <> 'draft' and t.deleted_at is null) or public.is_admin())));
-- Written only by the function below.
revoke insert, update, delete, truncate on public.tournament_rewards from anon, authenticated;

create or replace function public.admin_set_tournament_rewards(p_tournament_id uuid, p_rewards jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tournaments;
  v_old jsonb;
begin
  if not public.is_super_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into v_t from public.tournaments where id = p_tournament_id and deleted_at is null for update;
  if v_t.id is null then
    raise exception 'tournament not found' using errcode = 'no_data_found';
  end if;
  if v_t.rewards_paid_at is not null then
    raise exception 'rewards already paid' using errcode = 'check_violation';
  end if;
  if jsonb_typeof(p_rewards) is distinct from 'array' then
    raise exception 'rewards must be a list' using errcode = 'check_violation';
  end if;
  select coalesce(jsonb_agg(to_jsonb(r) - 'tournament_id' order by r.place), '[]'::jsonb) into v_old
    from public.tournament_rewards r where r.tournament_id = p_tournament_id;
  delete from public.tournament_rewards where tournament_id = p_tournament_id;
  insert into public.tournament_rewards (tournament_id, place, coins, xp)
    select p_tournament_id, x.place, coalesce(x.coins, 0), coalesce(x.xp, 0)
    from jsonb_to_recordset(p_rewards) as x(place smallint, coins integer, xp integer)
    where coalesce(x.coins, 0) <> 0 or coalesce(x.xp, 0) <> 0;
  perform public._admin_audit('update', 'tournament_rewards', p_tournament_id::text, jsonb_build_object('rewards', v_old), jsonb_build_object('rewards', p_rewards));
end;
$$;
revoke all on function public.admin_set_tournament_rewards(uuid, jsonb) from public, anon;
grant execute on function public.admin_set_tournament_rewards(uuid, jsonb) to authenticated;

-- Returns who was paid, so the admin site can notify them.
create or replace function public.pay_tournament_rewards(p_tournament_id uuid)
returns table (user_id uuid, place smallint, coins integer, xp integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tournaments;
  v_final public.tournament_matches;
  r record;
  v_count integer := 0;
begin
  if not public.is_super_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into v_t from public.tournaments t where t.id = p_tournament_id and t.deleted_at is null for update;
  if v_t.id is null then
    raise exception 'tournament not found' using errcode = 'no_data_found';
  end if;
  if v_t.rewards_paid_at is not null then
    raise exception 'rewards already paid' using errcode = 'check_violation';
  end if;
  if v_t.status <> 'completed' or v_t.winner_registration_id is null then
    raise exception 'tournament is not finished' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.tournament_rewards w where w.tournament_id = v_t.id) then
    raise exception 'no rewards set' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.match_disputes d join public.tournament_matches m on m.id = d.match_id
             where m.tournament_id = v_t.id and d.status = 'open') then
    raise exception 'a dispute is still open' using errcode = 'check_violation';
  end if;
  select * into v_final from public.tournament_matches m
    where m.tournament_id = v_t.id and m.stage = 'playoff' and m.next_match_id is null and m.status = 'completed'
    order by m.round desc limit 1;

  for r in
    with places as (
      select v_t.winner_registration_id as reg, 1::smallint as place
      union all
      select x.reg, 2::smallint from unnest(array[v_final.participant_a, v_final.participant_b]) as x(reg)
        where x.reg is not null and x.reg <> v_t.winner_registration_id
      union all
      select x.reg, 3::smallint
        from public.tournament_matches m cross join lateral unnest(array[m.participant_a, m.participant_b]) as x(reg)
        where m.next_match_id = v_final.id and m.status = 'completed' and not m.is_bye
          and x.reg is not null and x.reg <> m.winner_id
    )
    select distinct on (p.id) p.id as uid, pl.place as plc, w.coins as c, w.xp as e
    from places pl
    join public.tournament_registrations g on g.id = pl.reg and g.status = 'registered'
    join public.tournament_rewards w on w.tournament_id = v_t.id and w.place = pl.place
    join public.profiles p on p.id = any (g.roster)
    where not public.is_user_suspended(p.id)
    order by p.id, pl.place
  loop
    perform public.grant_reward(r.uid, r.c, r.e, 'tournament:' || v_t.id::text || ':reward:' || r.uid::text, 'Tournament: ' || v_t.slug || ' #' || r.plc::text);
    v_count := v_count + 1;
    user_id := r.uid; place := r.plc; coins := r.c; xp := r.e;
    return next;
  end loop;
  if v_count = 0 then
    raise exception 'nobody to pay' using errcode = 'check_violation';
  end if;
  update public.tournaments t set rewards_paid_at = now() where t.id = v_t.id;
  perform public._admin_audit('update', 'tournaments', v_t.id::text, null, jsonb_build_object('op', 'pay_rewards', 'players', v_count));
end;
$$;
revoke all on function public.pay_tournament_rewards(uuid) from public, anon;
grant execute on function public.pay_tournament_rewards(uuid) to authenticated;
