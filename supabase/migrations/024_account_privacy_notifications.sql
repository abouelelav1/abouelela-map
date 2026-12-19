-- =====================================================================================
-- 024: Account & privacy settings (ROADMAP 2.6) and notification preferences (2.7)
--
--   Privacy
--   * profiles.profile_visibility: public | followers | private. A hidden card returns no row
--     from get_player_card() (the owner and admins still see it).
--   * profiles.hide_activity: the public card hides tournaments and streak.
--   * profiles.show_on_leaderboard: opt out of the XP leaderboard (private profiles are
--     always left out).
--   Delete account (Google Play requirement)
--   * delete_my_account('DELETE'): removes the auth user; profile, wallet, cosmetics,
--     follows, notifications, tokens, registrations and builds go with it (cascades).
--     Refused while the player captains an active team or is in a running tournament, so
--     brackets and rosters never break. Soft-deleted teams they captained are removed.
--   Notification preferences
--   * notification_preferences: per category (tournaments, social, support, announcements)
--     plus quiet hours (Cairo time by default). Account notices and gifts always arrive.
--   * push_targets(user_ids, kind): admin-only list of device tokens allowed to receive a
--     push for that kind right now. The in-app inbox always keeps the notification.
-- =====================================================================================

-- 1. Privacy columns ----------------------------------------------------------------------
alter table public.profiles
  add column if not exists profile_visibility text not null default 'public',
  add column if not exists hide_activity boolean not null default false,
  add column if not exists show_on_leaderboard boolean not null default true;
alter table public.profiles drop constraint if exists profiles_visibility_check;
alter table public.profiles add constraint profiles_visibility_check
  check (profile_visibility in ('public', 'followers', 'private'));

create or replace function public.can_view_profile(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_owner
      and (
        p.profile_visibility = 'public'
        or p.id = (select auth.uid())
        or public.is_admin()
        or (p.profile_visibility = 'followers' and exists (
              select 1 from public.user_follows f where f.follower_id = (select auth.uid()) and f.followee_id = p.id))
      )
  );
$$;
revoke all on function public.can_view_profile(uuid) from public, anon, authenticated;

create or replace function public.get_player_card(p_player_number bigint)
returns table (
  player_number bigint,
  display_name text,
  country_code text,
  level integer,
  xp integer,
  achievements integer,
  tournaments_played integer,
  tournaments_won integer,
  followers integer,
  following integer,
  current_streak integer,
  member_since timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.player_number,
    p.display_name,
    p.country_code::text,
    public.player_level(coalesce(w.xp_balance, 0)),
    coalesce(w.xp_balance, 0),
    (select count(*)::int from public.user_achievements ua where ua.user_id = p.id),
    case when p.hide_activity and p.id is distinct from (select auth.uid()) then null else
      (select count(distinct r.tournament_id)::int from public.tournament_registrations r
         where r.status = 'registered' and (r.user_id = p.id or p.id = any (r.roster))) end,
    case when p.hide_activity and p.id is distinct from (select auth.uid()) then null else
      (select count(*)::int from public.tournaments t
         join public.tournament_registrations r on r.id = t.winner_registration_id
         where t.status = 'completed' and (r.user_id = p.id or p.id = any (r.roster))) end,
    (select count(*)::int from public.user_follows f where f.followee_id = p.id),
    (select count(*)::int from public.user_follows f where f.follower_id = p.id),
    case when p.hide_activity and p.id is distinct from (select auth.uid()) then null else
      coalesce((select s.current_streak from public.user_streaks s where s.user_id = p.id), 0) end,
    p.created_at
  from public.profiles p
  left join public.wallets w on w.user_id = p.id
  where p.player_number = p_player_number
    and public.can_view_profile(p.id);
$$;
revoke all on function public.get_player_card(bigint) from public;
grant execute on function public.get_player_card(bigint) to anon, authenticated;

create or replace function public.get_xp_leaderboard(p_limit integer default 50)
returns table (rank bigint, player_number bigint, display_name text, country_code text, level integer, xp integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    rank() over (order by w.xp_balance desc),
    p.player_number,
    p.display_name,
    p.country_code::text,
    public.player_level(w.xp_balance),
    w.xp_balance
  from public.wallets w
  join public.profiles p on p.id = w.user_id
  where w.xp_balance > 0
    and p.show_on_leaderboard
    and p.profile_visibility <> 'private'
    and not public.is_user_suspended(p.id)
  order by w.xp_balance desc, p.player_number
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.get_xp_leaderboard(integer) from public;
grant execute on function public.get_xp_leaderboard(integer) to anon, authenticated;

-- 2. Delete my account ---------------------------------------------------------------------
-- The ledger stays append-only, except while the owner's own account is being deleted
-- (the cascade must remove their rows; a local flag set only by delete_my_account).
create or replace function public.wallet_transactions_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('mobapro.account_deletion', true), '') = 'on' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'wallet transactions are append-only' using errcode = 'insufficient_privilege';
end;
$$;

create or replace function public.delete_my_account(p_confirm text)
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
  if p_confirm is distinct from 'DELETE' then
    raise exception 'confirmation required' using errcode = 'check_violation', hint = 'confirm_required';
  end if;
  if exists (select 1 from public.admin_roles where user_id = v_user) then
    raise exception 'admin accounts are removed by another admin' using errcode = 'check_violation', hint = 'admin_account';
  end if;
  if exists (
    select 1 from public.teams t
    where t.captain_id = v_user and t.deleted_at is null
      and exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id <> v_user)
  ) then
    raise exception 'transfer or disband your team first' using errcode = 'check_violation', hint = 'team_captain';
  end if;
  if exists (
    select 1 from public.tournament_registrations r
    join public.tournaments t on t.id = r.tournament_id
    where (r.user_id = v_user or v_user = any (r.roster))
      and r.status = 'registered'
      and t.status in ('registration', 'in_progress')
  ) then
    raise exception 'withdraw from running tournaments first' using errcode = 'check_violation', hint = 'active_tournament';
  end if;

  perform set_config('mobapro.account_deletion', 'on', true);
  -- Teams they captain with nobody else (active or soft-deleted) go with the account.
  delete from public.teams t where t.captain_id = v_user;
  delete from auth.users where id = v_user;
  perform set_config('mobapro.account_deletion', '', true);
end;
$$;
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

-- 3. Notification preferences ---------------------------------------------------------------
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tournaments boolean not null default true,
  social boolean not null default true,
  support boolean not null default true,
  announcements boolean not null default true,
  quiet_start smallint check (quiet_start between 0 and 23),
  quiet_end smallint check (quiet_end between 0 and 23),
  time_zone text not null default 'Africa/Cairo' check (char_length(time_zone) between 3 and 64),
  updated_at timestamptz not null default now(),
  check ((quiet_start is null) = (quiet_end is null))
);
alter table public.notification_preferences enable row level security;

create or replace function public.notification_preferences_check_tz()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'unknown time zone' using errcode = 'check_violation', hint = 'bad_time_zone';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists notification_preferences_check_tz_trg on public.notification_preferences;
create trigger notification_preferences_check_tz_trg
  before insert or update on public.notification_preferences
  for each row execute function public.notification_preferences_check_tz();

drop policy if exists "notification_preferences: own read" on public.notification_preferences;
create policy "notification_preferences: own read" on public.notification_preferences
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "notification_preferences: own insert" on public.notification_preferences;
create policy "notification_preferences: own insert" on public.notification_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "notification_preferences: own update" on public.notification_preferences;
create policy "notification_preferences: own update" on public.notification_preferences
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.notification_category(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind in ('tournament_bracket_ready', 'match_resolved') then 'tournaments'
    when p_kind in ('support_reply') then 'support'
    when p_kind in ('announcement') then 'announcements'
    when p_kind in ('follow') then 'social'
    else 'account'
  end;
$$;

-- True when a push of this kind may go to the user now (category on and outside quiet hours).
create or replace function public.push_allowed(p_user_id uuid, p_kind text, p_at timestamptz default now())
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.notification_preferences;
  v_cat text := public.notification_category(p_kind);
  v_hour int;
begin
  if v_cat = 'account' then
    return true;
  end if;
  select * into v from public.notification_preferences where user_id = p_user_id;
  if v.user_id is null then
    return true;
  end if;
  if (v_cat = 'tournaments' and not v.tournaments)
     or (v_cat = 'social' and not v.social)
     or (v_cat = 'support' and not v.support)
     or (v_cat = 'announcements' and not v.announcements) then
    return false;
  end if;
  if v.quiet_start is not null and v.quiet_start <> v.quiet_end then
    v_hour := extract(hour from (p_at at time zone v.time_zone))::int;
    if (v.quiet_start < v.quiet_end and v_hour >= v.quiet_start and v_hour < v.quiet_end)
       or (v.quiet_start > v.quiet_end and (v_hour >= v.quiet_start or v_hour < v.quiet_end)) then
      return false;
    end if;
  end if;
  return true;
end;
$$;
revoke all on function public.push_allowed(uuid, text, timestamptz) from public, anon, authenticated;

create or replace function public.push_targets(p_user_ids uuid[], p_kind text)
returns table (expo_push_token text, locale text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  return query
    select t.expo_push_token, t.locale
    from public.push_tokens t
    where t.enabled and t.user_id = any (coalesce(p_user_ids, '{}'))
      and public.push_allowed(t.user_id, p_kind);
end;
$$;
revoke all on function public.push_targets(uuid[], text) from public, anon;
grant execute on function public.push_targets(uuid[], text) to authenticated;
