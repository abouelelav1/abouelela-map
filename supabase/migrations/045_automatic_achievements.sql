-- =====================================================================================
-- MOBA PRO — Migration 045 (ROADMAP V.1)
--   * Achievements unlock by themselves. Until now only an admin could award them.
--       first-steps        when the account is created
--       verified-player    when a season verification is approved
--       first-tournament   when a real match (no bye, no forfeit) finishes, for both rosters
--       tournament-winner  when a tournament is completed, for the winning roster
--       draft-master       after 25 finished drafts (at most 5 counted a day)
--       streak-7           when the daily streak reaches 7
--     Each pays its reward once (same ledger reference as an admin award) and tells the player.
--   * Players who already qualified get theirs now (owner approval 2026-12-25).
--   * Public player cards include the photo path the leaderboard already shows.
-- =====================================================================================

-- Internal: no caller check, so it is never granted to anyone.
create or replace function public._unlock_achievement(p_user_id uuid, p_slug text, p_source_ref text, p_notify boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.achievements;
begin
  select * into v_a from public.achievements where slug = p_slug and is_active;
  if v_a.id is null then
    return false;
  end if;
  insert into public.user_achievements (user_id, achievement_id, source_ref)
    values (p_user_id, v_a.id, left(p_source_ref, 200))
    on conflict (user_id, achievement_id) do nothing;
  if not found then
    return false; -- already earned: nothing paid
  end if;
  if v_a.coins_reward > 0 or v_a.xp_reward > 0 then
    perform public.apply_wallet_delta(p_user_id, 'reward', v_a.coins_reward, v_a.xp_reward, null,
      'achievement:' || v_a.slug || ':' || p_user_id::text, 'Achievement: ' || v_a.slug);
  end if;
  if p_notify then
    insert into public.notifications (user_id, kind, title, body, route) values (p_user_id, 'gift',
      jsonb_build_object('ar', 'إنجاز جديد: ' || (v_a.title ->> 'ar'), 'en', 'Achievement unlocked: ' || (v_a.title ->> 'en')),
      jsonb_build_object('ar', 'كسبت ' || v_a.coins_reward || ' كوينز و ' || v_a.xp_reward || ' XP.',
                         'en', 'You earned ' || v_a.coins_reward || ' Coins and ' || v_a.xp_reward || ' XP.'),
      '/achievements');
  end if;
  return true;
end;
$$;
revoke all on function public._unlock_achievement(uuid, text, text, boolean) from public, anon, authenticated;

create or replace function public.award_achievement(p_user_id uuid, p_slug text, p_source_ref text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.achievements where slug = p_slug and is_active) then
    raise exception 'achievement not found' using errcode = 'no_data_found';
  end if;
  return public._unlock_achievement(p_user_id, p_slug, p_source_ref, false);
end;
$$;

-- One trigger function for every source. A failed reward must never undo a sign-up, a match or a check-in.
create or replace function public.unlock_from_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  begin
    if tg_table_name = 'profiles' then
      perform public._unlock_achievement(new.id, 'first-steps', 'signup', true);
    elsif tg_table_name = 'player_verifications' then
      if new.status = 'approved' then
        perform public._unlock_achievement(new.user_id, 'verified-player', 'verification:' || new.id::text, true);
      end if;
    elsif tg_table_name = 'user_streaks' then
      if new.longest_streak >= 7 then
        perform public._unlock_achievement(new.user_id, 'streak-7', 'streak', true);
      end if;
    elsif tg_table_name = 'tournament_matches' then
      if new.status = 'completed' and not new.is_bye and not new.forfeit then
        for v_user in
          select distinct p.id from public.tournament_registrations r join public.profiles p on p.id = any (r.roster)
          where r.id in (new.participant_a, new.participant_b)
        loop
          perform public._unlock_achievement(v_user, 'first-tournament', 'match:' || new.id::text, true);
        end loop;
      end if;
    elsif tg_table_name = 'tournaments' then
      if new.status = 'completed' and new.winner_registration_id is not null then
        for v_user in
          select distinct p.id from public.tournament_registrations r join public.profiles p on p.id = any (r.roster)
          where r.id = new.winner_registration_id
        loop
          perform public._unlock_achievement(v_user, 'tournament-winner', 'tournament:' || new.id::text, true);
        end loop;
      end if;
    end if;
  exception when others then
    raise warning 'achievement not unlocked (%): %', tg_table_name, sqlerrm;
  end;
  return null;
end;
$$;
revoke all on function public.unlock_from_event() from public, anon, authenticated;

-- Runs after profiles_create_wallet (triggers fire in name order).
create trigger profiles_unlock_achievement after insert on public.profiles for each row execute function public.unlock_from_event();
create trigger player_verifications_unlock after insert or update of status on public.player_verifications for each row execute function public.unlock_from_event();
create trigger user_streaks_unlock after insert or update of longest_streak on public.user_streaks for each row execute function public.unlock_from_event();
create trigger tournament_matches_unlock after update of status on public.tournament_matches for each row execute function public.unlock_from_event();
create trigger tournaments_unlock after update of status on public.tournaments for each row execute function public.unlock_from_event();

-- Finished drafts, for the 25-draft achievement. The app reports them, so the daily count is capped.
create table public.draft_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  drafts smallint not null default 1 check (drafts between 1 and 5),
  primary key (user_id, day)
);
alter table public.draft_days enable row level security;
create policy "draft_days: own or admin read" on public.draft_days for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
revoke all on public.draft_days from anon;
revoke insert, update, delete, truncate on public.draft_days from authenticated;

create or replace function public.record_mission_event(p_event_key text)
returns integer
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
  if p_event_key not in ('daily_login', 'open_hero', 'view_counter', 'save_build', 'share_build', 'complete_draft') then
    raise exception 'event is recorded by the server only' using errcode = 'insufficient_privilege';
  end if;
  if p_event_key = 'complete_draft' and not public.is_user_suspended(v_user) then
    insert into public.draft_days as d (user_id, day) values (v_user, (now() at time zone 'Africa/Cairo')::date)
      on conflict (user_id, day) do update set drafts = d.drafts + 1 where d.drafts < 5;
    if (select sum(drafts) from public.draft_days where user_id = v_user) >= 25 then
      perform public._unlock_achievement(v_user, 'draft-master', 'drafts', true);
    end if;
  end if;
  return public.bump_mission_progress(v_user, p_event_key);
end;
$$;

create or replace function public.get_player_profile(p_player_number bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  v_self boolean;
  v_show_activity boolean;
begin
  select * into p from public.profiles where player_number = p_player_number;
  if p.id is null or not public.can_view_profile(p.id) then
    return null;
  end if;
  v_self := p.id = (select auth.uid());
  v_show_activity := v_self or not p.hide_activity or public.is_admin();

  return jsonb_build_object(
    'bio', p.bio,
    'avatar_path', p.avatar_url,
    'in_game_rank', p.in_game_rank,
    'roles', to_jsonb(p.favorite_roles),
    'main_heroes', to_jsonb(p.favorite_hero_ids),
    'languages', to_jsonb(p.languages),
    'play_times', to_jsonb(p.play_times),
    'game_verified', exists (select 1 from public.game_accounts g where g.user_id = p.id and g.is_verified),
    'showcase', coalesce((
      select jsonb_agg(jsonb_build_object('slug', a.slug, 'title', a.title, 'category', a.category, 'icon_url', a.icon_url)
                       order by array_position(p.showcased_achievement_ids, a.id))
      from public.achievements a
      where a.id = any (p.showcased_achievement_ids)
    ), '[]'::jsonb),
    'activity', case when not v_show_activity then null else coalesce((
      select jsonb_agg(e order by (e ->> 'at') desc) from (
        select * from (
          select jsonb_build_object('type', 'achievement', 'at', ua.earned_at, 'title', a.title) as e
          from public.user_achievements ua join public.achievements a on a.id = ua.achievement_id
          where ua.user_id = p.id
          union all
          select jsonb_build_object('type', 'tournament_joined', 'at', r.created_at, 'title', t.title, 'tournament_id', t.id)
          from public.tournament_registrations r join public.tournaments t on t.id = r.tournament_id
          where (r.user_id = p.id or p.id = any (r.roster)) and t.deleted_at is null and t.status <> 'draft'
          union all
          select jsonb_build_object('type', 'tournament_won', 'at', t.updated_at, 'title', t.title, 'tournament_id', t.id)
          from public.tournaments t join public.tournament_registrations r on r.id = t.winner_registration_id
          where t.status = 'completed' and (r.user_id = p.id or p.id = any (r.roster))
        ) all_events
        order by (e ->> 'at') desc
        limit 15
      ) recent
    ), '[]'::jsonb) end
  );
end;
$$;

-- Players who already qualified.
do $$
declare
  r record;
begin
  for r in
    select id as uid, 'first-steps' as slug from public.profiles
    union all select distinct user_id, 'verified-player' from public.player_verifications where status = 'approved'
    union all select user_id, 'streak-7' from public.user_streaks where longest_streak >= 7
  loop
    perform public._unlock_achievement(r.uid, r.slug, 'backfill:045', true);
  end loop;
end;
$$;
