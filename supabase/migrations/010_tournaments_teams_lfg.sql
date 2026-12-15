-- =====================================================================================
-- MOBA PRO — Migration 010: Tournaments, Teams, LFG, XP Missions, Support Tickets
--
-- Security model (same as 001–009):
--   * RLS on every table. Players never write competitive state directly: registrations,
--     brackets, results, disputes, team rosters and mission progress change only through
--     SECURITY DEFINER RPCs that check auth.uid(), ownership and the 90-day verification.
--   * "Active verification" = an approved player_verifications row with expires_at > now().
--   * Admin actions on competitive tables are audited (audit_row_change, actor = auth.uid()).
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Shared helpers
-- -------------------------------------------------------------------------------------

-- True when the user holds an approved, unexpired seasonal verification.
create or replace function public.has_active_verification(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null and exists (
    select 1 from public.player_verifications v
    where v.user_id = p_user_id and v.status = 'approved' and v.expires_at > now()
  );
$$;

-- The verification row that is currently active for a user (null when none).
create or replace function public.active_verification(p_user_id uuid)
returns public.player_verifications
language sql
stable
security definer
set search_path = ''
as $$
  select v.* from public.player_verifications v
  where v.user_id = p_user_id and v.status = 'approved' and v.expires_at > now()
  order by v.expires_at desc
  limit 1;
$$;

-- -------------------------------------------------------------------------------------
-- Teams
-- -------------------------------------------------------------------------------------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 3 and 32),
  tag text not null check (tag ~ '^[A-Z0-9]{2,5}$'),
  captain_id uuid not null references auth.users (id) on delete restrict,
  description text check (description is null or char_length(description) <= 280),
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  max_members smallint not null default 7 check (max_members between 5 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index teams_name_live_idx on public.teams (lower(btrim(name))) where deleted_at is null;
create unique index teams_tag_live_idx on public.teams (tag) where deleted_at is null;
create index teams_captain_idx on public.teams (captain_id) where deleted_at is null;

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('captain', 'member', 'substitute')),
  game_role public.hero_role,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create unique index team_members_one_captain_idx on public.team_members (team_id) where member_role = 'captain';
create index team_members_user_idx on public.team_members (user_id);

-- Invite codes live apart from teams so the public team list never exposes them.
create table public.team_invite_codes (
  team_id uuid primary key references public.teams (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{10}$'),
  created_at timestamptz not null default now()
);

create or replace function public.new_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
$$;

create or replace function public.is_team_member(p_team_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.team_members m where m.team_id = p_team_id and m.user_id = p_user_id);
$$;

create or replace function public.is_team_captain(p_team_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teams t
    where t.id = p_team_id and t.captain_id = p_user_id and t.deleted_at is null
  );
$$;

-- Create a team; the caller becomes captain. Requires an active seasonal verification.
create or replace function public.create_team(p_name text, p_tag text, p_description text default null)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_team public.teams;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if not public.has_active_verification(v_user) then
    raise exception 'active seasonal verification required' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.teams where captain_id = v_user and deleted_at is null) >= 3 then
    raise exception 'captain team limit reached (3)' using errcode = 'check_violation';
  end if;
  insert into public.teams (name, tag, captain_id, description)
  values (btrim(p_name), upper(btrim(p_tag)), v_user, nullif(btrim(p_description), ''))
  returning * into v_team;
  insert into public.team_members (team_id, user_id, member_role) values (v_team.id, v_user, 'captain');
  insert into public.team_invite_codes (team_id, code) values (v_team.id, public.new_invite_code());
  return v_team;
end;
$$;

create or replace function public.update_team(p_team_id uuid, p_name text, p_tag text, p_description text, p_logo_url text)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.teams;
begin
  if not public.is_team_captain(p_team_id, (select auth.uid())) then
    raise exception 'only the team captain can edit the team' using errcode = 'insufficient_privilege';
  end if;
  update public.teams
    set name = btrim(p_name), tag = upper(btrim(p_tag)), description = nullif(btrim(p_description), ''),
        logo_url = nullif(btrim(p_logo_url), '')
    where id = p_team_id
    returning * into v_team;
  return v_team;
end;
$$;

-- Join with an invite code. Requires an active seasonal verification.
create or replace function public.join_team(p_code text)
returns public.team_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_team public.teams;
  v_member public.team_members;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if not public.has_active_verification(v_user) then
    raise exception 'active seasonal verification required' using errcode = 'insufficient_privilege';
  end if;
  select t.* into v_team
    from public.team_invite_codes c join public.teams t on t.id = c.team_id
    where c.code = upper(btrim(p_code)) and t.deleted_at is null
    for update of t;
  if v_team.id is null then
    raise exception 'invalid invite code' using errcode = 'no_data_found';
  end if;
  if public.is_team_member(v_team.id, v_user) then
    raise exception 'already a member of this team' using errcode = 'unique_violation';
  end if;
  if (select count(*) from public.team_members where team_id = v_team.id) >= v_team.max_members then
    raise exception 'team is full' using errcode = 'check_violation';
  end if;
  insert into public.team_members (team_id, user_id, member_role) values (v_team.id, v_user, 'member')
  returning * into v_member;
  return v_member;
end;
$$;

create or replace function public.leave_team(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if not public.is_team_member(p_team_id, v_user) then
    raise exception 'not a member of this team' using errcode = 'no_data_found';
  end if;
  if public.is_team_captain(p_team_id, v_user) then
    raise exception 'transfer captaincy or disband the team before leaving' using errcode = 'check_violation';
  end if;
  if public.team_locked_in_tournament(p_team_id) then
    raise exception 'roster is locked by an active tournament' using errcode = 'check_violation';
  end if;
  delete from public.team_members where team_id = p_team_id and user_id = v_user;
end;
$$;

create or replace function public.remove_team_member(p_team_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_team_captain(p_team_id, (select auth.uid())) then
    raise exception 'only the team captain can remove members' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'the captain cannot remove themself' using errcode = 'check_violation';
  end if;
  if public.team_locked_in_tournament(p_team_id) then
    raise exception 'roster is locked by an active tournament' using errcode = 'check_violation';
  end if;
  delete from public.team_members where team_id = p_team_id and user_id = p_user_id;
end;
$$;

create or replace function public.transfer_team_captain(p_team_id uuid, p_new_captain uuid)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_team public.teams;
begin
  if not public.is_team_captain(p_team_id, v_user) then
    raise exception 'only the team captain can transfer captaincy' using errcode = 'insufficient_privilege';
  end if;
  if not public.is_team_member(p_team_id, p_new_captain) or p_new_captain = v_user then
    raise exception 'new captain must be another team member' using errcode = 'check_violation';
  end if;
  update public.team_members set member_role = 'member' where team_id = p_team_id and user_id = v_user;
  update public.team_members set member_role = 'captain' where team_id = p_team_id and user_id = p_new_captain;
  update public.teams set captain_id = p_new_captain where id = p_team_id returning * into v_team;
  return v_team;
end;
$$;

create or replace function public.regenerate_team_invite(p_team_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := public.new_invite_code();
begin
  if not public.is_team_captain(p_team_id, (select auth.uid())) then
    raise exception 'only the team captain can reset the invite code' using errcode = 'insufficient_privilege';
  end if;
  update public.team_invite_codes set code = v_code, created_at = now() where team_id = p_team_id;
  return v_code;
end;
$$;

create or replace function public.disband_team(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_team_captain(p_team_id, (select auth.uid())) then
    raise exception 'only the team captain can disband the team' using errcode = 'insufficient_privilege';
  end if;
  if public.team_locked_in_tournament(p_team_id) then
    raise exception 'team is registered in an active tournament' using errcode = 'check_violation';
  end if;
  update public.teams set deleted_at = now() where id = p_team_id;
  delete from public.team_invite_codes where team_id = p_team_id;
end;
$$;

-- -------------------------------------------------------------------------------------
-- LFG (looking for group)
-- -------------------------------------------------------------------------------------
create table public.lfg_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('player_looking_for_team', 'team_looking_for_player')),
  team_id uuid references public.teams (id) on delete cascade,
  roles public.hero_role[] not null check (cardinality(roles) between 1 and 5),
  rank text not null check (rank in (
    'warrior', 'elite', 'master', 'grandmaster', 'epic', 'legend',
    'mythic', 'mythical_honor', 'mythical_glory', 'mythical_immortal'
  )),
  -- Copied from the active verification by a trigger, never from the client.
  server_id text not null,
  total_matches integer not null check (total_matches >= 0),
  min_total_matches integer not null default 0 check (min_total_matches between 0 and 200000),
  languages text[] not null default '{ar}' check (languages <@ array['ar', 'en']::text[] and cardinality(languages) >= 1),
  note text check (note is null or char_length(note) <= 280),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((kind = 'team_looking_for_player') = (team_id is not null))
);
create index lfg_posts_roles_idx on public.lfg_posts using gin (roles);
create index lfg_posts_live_idx on public.lfg_posts (rank, total_matches desc, expires_at) where deleted_at is null;
create index lfg_posts_user_idx on public.lfg_posts (user_id);

create or replace function public.lfg_posts_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_verification public.player_verifications;
begin
  if new.deleted_at is not null and tg_op = 'UPDATE' then
    return new; -- soft delete is always allowed for the owner
  end if;
  v_verification := public.active_verification(new.user_id);
  if v_verification.id is null then
    raise exception 'active seasonal verification required' using errcode = 'insufficient_privilege';
  end if;
  -- Trusted numbers come from the verified screenshot, not from the form.
  new.server_id := v_verification.mlbb_server_id;
  new.total_matches := v_verification.total_matches;
  if new.expires_at > now() + interval '14 days' then
    new.expires_at := now() + interval '14 days';
  end if;
  if new.team_id is not null and not public.is_team_captain(new.team_id, new.user_id) then
    raise exception 'only the team captain can post for the team' using errcode = 'insufficient_privilege';
  end if;
  if tg_op = 'INSERT' and (
    select count(*) from public.lfg_posts
    where user_id = new.user_id and deleted_at is null and expires_at > now()
  ) >= 3 then
    raise exception 'active LFG post limit reached (3)' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger lfg_posts_guard_trg before insert or update on public.lfg_posts
  for each row execute function public.lfg_posts_guard();

-- -------------------------------------------------------------------------------------
-- Tournaments
-- -------------------------------------------------------------------------------------
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (public.is_slug(slug)),
  title jsonb not null check (public.is_localized(title)),
  description jsonb check (description is null or public.is_localized(description)),
  rules jsonb check (rules is null or public.is_localized(rules)),
  prize_pool jsonb check (prize_pool is null or public.is_localized(prize_pool)),
  -- Single elimination ships first; double elimination is a later migration.
  format text not null default 'single_elimination' check (format in ('single_elimination')),
  team_size smallint not null check (team_size in (1, 5)),
  max_participants integer not null check (max_participants between 2 and 256),
  best_of smallint not null default 1 check (best_of in (1, 3, 5, 7)),
  entry_fee_egp numeric(10, 2) not null default 0 check (entry_fee_egp >= 0),
  banner_url text check (banner_url is null or banner_url ~ '^https://'),
  registration_opens_at timestamptz not null,
  registration_closes_at timestamptz not null,
  starts_at timestamptz not null,
  status text not null default 'draft'
    check (status in ('draft', 'registration', 'in_progress', 'completed', 'cancelled')),
  winner_registration_id uuid,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (registration_opens_at < registration_closes_at and registration_closes_at <= starts_at)
);
create index tournaments_status_idx on public.tournaments (status, starts_at) where deleted_at is null;

create table public.tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  team_id uuid references public.teams (id) on delete set null,
  -- Players locked in at registration (solo: the registrant; team: the roster).
  roster uuid[] not null check (cardinality(roster) >= 1),
  status text not null default 'registered'
    check (status in ('pending_payment', 'registered', 'withdrawn', 'disqualified')),
  seed integer check (seed is null or seed >= 1),
  payment_order_id uuid references public.payment_orders (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);
create unique index tournament_registrations_team_idx on public.tournament_registrations (tournament_id, team_id) where team_id is not null;
create index tournament_registrations_roster_idx on public.tournament_registrations using gin (roster);

-- Rosters locked into a live tournament cannot change until it ends.
create or replace function public.team_locked_in_tournament(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tournament_registrations r
    join public.tournaments t on t.id = r.tournament_id
    where r.team_id = p_team_id and r.status in ('pending_payment', 'registered')
      and t.status in ('registration', 'in_progress') and t.deleted_at is null
  );
$$;

alter table public.tournaments
  add constraint tournaments_winner_fk foreign key (winner_registration_id)
  references public.tournament_registrations (id) on delete set null;

create table public.tournament_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  round smallint not null check (round >= 1),
  position smallint not null check (position >= 0),
  participant_a uuid references public.tournament_registrations (id) on delete set null,
  participant_b uuid references public.tournament_registrations (id) on delete set null,
  winner_id uuid references public.tournament_registrations (id) on delete set null,
  score_a smallint check (score_a is null or score_a between 0 and 4),
  score_b smallint check (score_b is null or score_b between 0 and 4),
  status text not null default 'pending'
    check (status in ('pending', 'ready', 'awaiting_confirmation', 'disputed', 'completed')),
  is_bye boolean not null default false,
  scheduled_at timestamptz,
  reported_by_registration uuid references public.tournament_registrations (id) on delete set null,
  reported_by_user uuid references auth.users (id) on delete set null,
  reported_at timestamptz,
  evidence_path text,
  confirmed_at timestamptz,
  next_match_id uuid references public.tournament_matches (id) on delete set null,
  next_slot text check (next_slot is null or next_slot in ('a', 'b')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, round, position),
  check (winner_id is null or winner_id = participant_a or winner_id = participant_b)
);
create index tournament_matches_participants_idx on public.tournament_matches (participant_a, participant_b);

create table public.match_disputes (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.tournament_matches (id) on delete cascade,
  raised_by_registration uuid not null references public.tournament_registrations (id) on delete cascade,
  raised_by_user uuid not null references auth.users (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 10 and 500),
  evidence_path text,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 500),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index match_disputes_one_open_idx on public.match_disputes (match_id) where status = 'open';

-- Which side of a match the user captains ('a', 'b' or null).
create or replace function public.match_side_of(p_match public.tournament_matches, p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.tournament_registrations r where r.id = p_match.participant_a and r.user_id = p_user_id) then 'a'
    when exists (select 1 from public.tournament_registrations r where r.id = p_match.participant_b and r.user_id = p_user_id) then 'b'
  end;
$$;

-- Register the caller (solo) or the caller's team. All verification and roster rules live here.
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
    select count(*) into v_unverified from unnest(v_roster) u(id) where not public.has_active_verification(u.id);
    if v_unverified > 0 then
      raise exception '% roster player(s) need an active seasonal verification', v_unverified using errcode = 'insufficient_privilege';
    end if;
  end if;

  if exists (
    select 1 from public.tournament_registrations r
    where r.tournament_id = p_tournament_id and r.status in ('pending_payment', 'registered') and r.roster && v_roster
  ) then
    raise exception 'a player is already registered in this tournament' using errcode = 'unique_violation';
  end if;
  if (
    select count(*) from public.tournament_registrations r
    where r.tournament_id = p_tournament_id and r.status in ('pending_payment', 'registered')
  ) >= v_t.max_participants then
    raise exception 'tournament is full' using errcode = 'check_violation';
  end if;

  insert into public.tournament_registrations (tournament_id, user_id, team_id, roster, status)
  values (
    p_tournament_id, v_user, p_team_id, v_roster,
    case when v_t.entry_fee_egp > 0 then 'pending_payment' else 'registered' end
  )
  on conflict (tournament_id, user_id) do update
    set team_id = excluded.team_id, roster = excluded.roster, status = excluded.status, updated_at = now()
    where public.tournament_registrations.status = 'withdrawn'
  returning * into v_reg;
  if v_reg.id is null then
    raise exception 'already registered' using errcode = 'unique_violation';
  end if;
  return v_reg;
end;
$$;

create or replace function public.withdraw_registration(p_registration_id uuid)
returns public.tournament_registrations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg public.tournament_registrations;
begin
  update public.tournament_registrations r
    set status = 'withdrawn', updated_at = now()
    from public.tournaments t
    where r.id = p_registration_id and r.user_id = (select auth.uid())
      and t.id = r.tournament_id and t.status = 'registration'
      and r.status in ('pending_payment', 'registered')
    returning r.* into v_reg;
  if v_reg.id is null then
    raise exception 'registration cannot be withdrawn' using errcode = 'check_violation';
  end if;
  return v_reg;
end;
$$;

-- Moves the winner of a completed match into the next match, or finishes the tournament.
create or replace function public.advance_match_winner(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.tournament_matches;
  v_next public.tournament_matches;
begin
  select * into v_m from public.tournament_matches where id = p_match_id;
  if v_m.status <> 'completed' or v_m.winner_id is null then
    raise exception 'match is not completed' using errcode = 'check_violation';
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
    update public.tournament_matches set status = 'ready' where id = v_next.id;
  end if;
end;
$$;

-- Admin: build the single-elimination bracket from registered participants (seed order, then
-- registration time). Standard seeding: top seeds receive the byes, byes advance at once.
create or replace function public.generate_tournament_bracket(p_tournament_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.tournaments;
  v_parts uuid[];
  v_n integer;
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
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_t from public.tournaments where id = p_tournament_id and deleted_at is null for update;
  if v_t.id is null or v_t.status <> 'registration' then
    raise exception 'tournament must be in registration' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.tournament_matches where tournament_id = p_tournament_id) then
    raise exception 'bracket already generated' using errcode = 'unique_violation';
  end if;
  select array_agg(r.id order by r.seed nulls last, r.created_at, r.id) into v_parts
    from public.tournament_registrations r
    where r.tournament_id = p_tournament_id and r.status = 'registered';
  v_n := coalesce(cardinality(v_parts), 0);
  if v_n < 2 then
    raise exception 'at least 2 registered participants are needed' using errcode = 'check_violation';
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

  -- Create every match, last round first, so each match can point at its next one.
  for v_r in reverse v_rounds..1 loop
    for v_p in 0..(v_size / (2 ^ v_r)::integer) - 1 loop
      v_next := null;
      if v_r < v_rounds then
        select id into v_next from public.tournament_matches
          where tournament_id = p_tournament_id and round = v_r + 1 and position = v_p / 2;
      end if;
      insert into public.tournament_matches (tournament_id, round, position, next_match_id, next_slot)
      values (p_tournament_id, v_r, v_p, v_next, case when v_next is null then null when v_p % 2 = 0 then 'a' else 'b' end);
    end loop;
  end loop;

  update public.tournaments set status = 'in_progress' where id = p_tournament_id;

  for v_p in 0..(v_size / 2) - 1 loop
    v_a := case when v_order[2 * v_p + 1] <= v_n then v_parts[v_order[2 * v_p + 1]] end;
    v_b := case when v_order[2 * v_p + 2] <= v_n then v_parts[v_order[2 * v_p + 2]] end;
    update public.tournament_matches
      set participant_a = v_a, participant_b = v_b,
          status = case when v_a is not null and v_b is not null then 'ready' else 'completed' end,
          is_bye = (v_a is null or v_b is null),
          winner_id = case when v_a is null then v_b when v_b is null then v_a end
      where tournament_id = p_tournament_id and round = 1 and position = v_p
      returning id into v_match;
    if v_a is null or v_b is null then
      perform public.advance_match_winner(v_match);
    end if;
  end loop;
  return v_size - 1;
end;
$$;

-- A captain reports the result of a ready match with screenshot evidence in match-evidence/<uid>/.
create or replace function public.report_match_result(
  p_match_id uuid, p_winner_id uuid, p_score_a smallint, p_score_b smallint, p_evidence_path text
)
returns public.tournament_matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_m public.tournament_matches;
  v_side text;
  v_best_of smallint;
  v_wins smallint;
begin
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  if v_m.id is null then
    raise exception 'match not found' using errcode = 'no_data_found';
  end if;
  v_side := public.match_side_of(v_m, v_user);
  if v_side is null then
    raise exception 'only a participating captain can report' using errcode = 'insufficient_privilege';
  end if;
  if v_m.status <> 'ready' then
    raise exception 'match is not waiting for a result' using errcode = 'check_violation';
  end if;
  if p_winner_id is distinct from v_m.participant_a and p_winner_id is distinct from v_m.participant_b then
    raise exception 'winner must be one of the two participants' using errcode = 'check_violation';
  end if;
  select best_of into v_best_of from public.tournaments where id = v_m.tournament_id;
  v_wins := (v_best_of + 1) / 2;
  if (p_winner_id = v_m.participant_a and not (p_score_a = v_wins and p_score_b between 0 and v_wins - 1))
     or (p_winner_id = v_m.participant_b and not (p_score_b = v_wins and p_score_a between 0 and v_wins - 1)) then
    raise exception 'score does not match a best-of-% win', v_best_of using errcode = 'check_violation';
  end if;
  if p_evidence_path is null or p_evidence_path !~ ('^' || v_user::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'screenshot evidence is required' using errcode = 'check_violation';
  end if;
  update public.tournament_matches
    set winner_id = p_winner_id, score_a = p_score_a, score_b = p_score_b, status = 'awaiting_confirmation',
        reported_by_registration = case v_side when 'a' then v_m.participant_a else v_m.participant_b end,
        reported_by_user = v_user, reported_at = now(), evidence_path = p_evidence_path
    where id = p_match_id
    returning * into v_m;
  return v_m;
end;
$$;

-- The opposing captain accepts the reported result; the winner advances.
create or replace function public.confirm_match_result(p_match_id uuid)
returns public.tournament_matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.tournament_matches;
  v_side text;
begin
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  v_side := public.match_side_of(v_m, (select auth.uid()));
  if v_side is null or v_m.status <> 'awaiting_confirmation'
     or (case v_side when 'a' then v_m.participant_a else v_m.participant_b end) = v_m.reported_by_registration then
    raise exception 'only the opposing captain can confirm a reported result' using errcode = 'insufficient_privilege';
  end if;
  update public.tournament_matches set status = 'completed', confirmed_at = now() where id = p_match_id returning * into v_m;
  perform public.advance_match_winner(p_match_id);
  return v_m;
end;
$$;

-- The opposing captain contests the reported result; an admin decides.
create or replace function public.dispute_match_result(p_match_id uuid, p_reason text, p_evidence_path text default null)
returns public.match_disputes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_m public.tournament_matches;
  v_side text;
  v_reg uuid;
  v_d public.match_disputes;
begin
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  v_side := public.match_side_of(v_m, v_user);
  v_reg := case v_side when 'a' then v_m.participant_a when 'b' then v_m.participant_b end;
  if v_side is null or v_m.status <> 'awaiting_confirmation' or v_reg = v_m.reported_by_registration then
    raise exception 'only the opposing captain can dispute a reported result' using errcode = 'insufficient_privilege';
  end if;
  if p_evidence_path is not null and p_evidence_path !~ ('^' || v_user::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'evidence must be your own upload' using errcode = 'check_violation';
  end if;
  update public.tournament_matches set status = 'disputed' where id = p_match_id;
  insert into public.match_disputes (match_id, raised_by_registration, raised_by_user, reason, evidence_path)
  values (p_match_id, v_reg, v_user, btrim(p_reason), p_evidence_path)
  returning * into v_d;
  return v_d;
end;
$$;

-- Admin: set the final result of a ready, reported or disputed match (walkovers included).
create or replace function public.admin_resolve_match(
  p_match_id uuid, p_winner_id uuid, p_score_a smallint, p_score_b smallint, p_note text default null
)
returns public.tournament_matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.tournament_matches;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  if v_m.id is null or v_m.status not in ('ready', 'awaiting_confirmation', 'disputed') then
    raise exception 'match cannot be resolved in its current state' using errcode = 'check_violation';
  end if;
  if p_winner_id is distinct from v_m.participant_a and p_winner_id is distinct from v_m.participant_b then
    raise exception 'winner must be one of the two participants' using errcode = 'check_violation';
  end if;
  update public.tournament_matches
    set winner_id = p_winner_id, score_a = p_score_a, score_b = p_score_b, status = 'completed', confirmed_at = now()
    where id = p_match_id
    returning * into v_m;
  update public.match_disputes
    set status = 'resolved', resolution_note = p_note, resolved_by = (select auth.uid()), resolved_at = now()
    where match_id = p_match_id and status = 'open';
  perform public.advance_match_winner(p_match_id);
  return v_m;
end;
$$;

-- Admin / scheduled job: accept results nobody contested within p_hours.
create or replace function public.finalize_stale_match_reports(p_hours integer default 24)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  for v_id in
    select id from public.tournament_matches
    where status = 'awaiting_confirmation' and reported_at < now() - make_interval(hours => greatest(p_hours, 1))
    order by round, position
  loop
    update public.tournament_matches set status = 'completed', confirmed_at = now() where id = v_id;
    perform public.advance_match_winner(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- -------------------------------------------------------------------------------------
-- XP missions (XP only — no virtual currency)
-- -------------------------------------------------------------------------------------
create table public.xp_missions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (public.is_slug(slug)),
  title jsonb not null check (public.is_localized(title)),
  description jsonb check (description is null or public.is_localized(description)),
  cadence text not null check (cadence in ('daily', 'weekly', 'season')),
  event_key text not null check (event_key in (
    'daily_login', 'open_hero', 'view_counter', 'save_build', 'share_build', 'complete_draft',
    'tournament_match_played', 'verify_profile'
  )),
  target_count integer not null check (target_count between 1 and 100),
  xp_reward integer not null check (xp_reward between 1 and 1000),
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table public.user_mission_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  mission_id uuid not null references public.xp_missions (id) on delete cascade,
  period_key text not null,
  progress integer not null default 0 check (progress >= 0),
  completed_at timestamptz,
  claimed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, mission_id, period_key),
  check (claimed_at is null or completed_at is not null)
);

-- Period a mission counts in, on Cairo time: day, ISO week or quarter (a ~90-day season).
create or replace function public.mission_period_key(p_cadence text, p_at timestamptz default now())
returns text
language sql
stable
set search_path = ''
as $$
  select case p_cadence
    when 'daily' then to_char(p_at at time zone 'Africa/Cairo', 'YYYY-MM-DD')
    when 'weekly' then to_char(p_at at time zone 'Africa/Cairo', 'IYYY-"W"IW')
    else to_char(p_at at time zone 'Africa/Cairo', 'YYYY-"Q"Q')
  end;
$$;

-- Internal: advance every active mission listening to an event (capped at its target).
create or replace function public.bump_mission_progress(p_user_id uuid, p_event_key text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mission public.xp_missions;
  v_count integer := 0;
  v_period text;
begin
  for v_mission in
    select * from public.xp_missions
    where is_active and event_key = p_event_key and starts_at <= now() and (ends_at is null or ends_at > now())
  loop
    v_period := public.mission_period_key(v_mission.cadence);
    insert into public.user_mission_progress (user_id, mission_id, period_key, progress)
    values (p_user_id, v_mission.id, v_period, 0)
    on conflict do nothing;
    update public.user_mission_progress
      set progress = least(progress + 1, v_mission.target_count),
          completed_at = case when progress + 1 >= v_mission.target_count then coalesce(completed_at, now()) else completed_at end,
          updated_at = now()
      where user_id = p_user_id and mission_id = v_mission.id and period_key = v_period
        and progress < v_mission.target_count;
    if found then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- Client-reported events. Server-verified events (matches, verification) are excluded.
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
  return public.bump_mission_progress(v_user, p_event_key);
end;
$$;

-- Claim the XP of a completed mission once per period.
create or replace function public.claim_mission_reward(p_mission_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_mission public.xp_missions;
  v_row public.user_mission_progress;
  v_period text;
begin
  select * into v_mission from public.xp_missions where id = p_mission_id;
  if v_user is null or v_mission.id is null then
    raise exception 'mission not found' using errcode = 'no_data_found';
  end if;
  v_period := public.mission_period_key(v_mission.cadence);
  select * into v_row from public.user_mission_progress
    where user_id = v_user and mission_id = p_mission_id and period_key = v_period
    for update;
  if v_row.completed_at is null then
    raise exception 'mission is not completed yet' using errcode = 'check_violation';
  end if;
  if v_row.claimed_at is not null then
    raise exception 'reward already claimed' using errcode = 'unique_violation';
  end if;
  update public.user_mission_progress set claimed_at = now(), updated_at = now()
    where user_id = v_user and mission_id = p_mission_id and period_key = v_period;
  perform public.apply_wallet_delta(
    v_user, 'reward', 0, v_mission.xp_reward, null,
    'mission:' || p_mission_id::text || ':' || v_period, 'XP mission: ' || v_mission.slug
  );
  return v_mission.xp_reward;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Support tickets
-- -------------------------------------------------------------------------------------
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('account', 'verification', 'payment', 'tournament', 'bug', 'other')),
  subject text not null check (char_length(btrim(subject)) between 5 and 120),
  status text not null default 'open' check (status in ('open', 'in_progress', 'awaiting_user', 'resolved', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  related_payment_order_id uuid references public.payment_orders (id) on delete set null,
  related_tournament_id uuid references public.tournaments (id) on delete set null,
  assigned_to uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index support_tickets_queue_idx on public.support_tickets (status, priority, created_at) where status not in ('resolved', 'closed');

create table public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  is_staff boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  attachment_path text,
  created_at timestamptz not null default now()
);
create index support_ticket_messages_ticket_idx on public.support_ticket_messages (ticket_id, created_at);

-- Players open tickets as open / normal, unassigned; they may only point at their own orders.
create or replace function public.support_tickets_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  new.status := 'open';
  new.priority := 'normal';
  new.assigned_to := null;
  new.closed_at := null;
  if new.related_payment_order_id is not null and not exists (
    select 1 from public.payment_orders o where o.id = new.related_payment_order_id and o.user_id = new.user_id
  ) then
    raise exception 'payment order not found' using errcode = 'no_data_found';
  end if;
  if (select count(*) from public.support_tickets where user_id = new.user_id and status not in ('resolved', 'closed')) >= 5 then
    raise exception 'open ticket limit reached (5)' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger support_tickets_guard_trg before insert on public.support_tickets
  for each row execute function public.support_tickets_guard();

create or replace function public.support_messages_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.is_staff := public.is_admin();
  if not new.is_staff and exists (select 1 from public.support_tickets t where t.id = new.ticket_id and t.status = 'closed') then
    raise exception 'ticket is closed' using errcode = 'check_violation';
  end if;
  if new.attachment_path is not null and new.attachment_path !~ ('^' || new.author_id::text || '/') then
    raise exception 'attachment must be your own upload' using errcode = 'check_violation';
  end if;
  -- A player reply re-opens a ticket that was waiting on them.
  if not new.is_staff then
    update public.support_tickets set status = 'open', updated_at = now()
      where id = new.ticket_id and status = 'awaiting_user';
  end if;
  return new;
end;
$$;
create trigger support_messages_guard_trg before insert on public.support_ticket_messages
  for each row execute function public.support_messages_guard();

create or replace function public.close_my_ticket(p_ticket_id uuid)
returns public.support_tickets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.support_tickets;
begin
  update public.support_tickets set status = 'closed', closed_at = now()
    where id = p_ticket_id and user_id = (select auth.uid()) and status <> 'closed'
    returning * into v_t;
  if v_t.id is null then
    raise exception 'ticket not found' using errcode = 'no_data_found';
  end if;
  return v_t;
end;
$$;

-- -------------------------------------------------------------------------------------
-- updated_at + audit
-- -------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'teams', 'lfg_posts', 'tournaments', 'tournament_registrations', 'tournament_matches',
    'xp_missions', 'support_tickets'
  ] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end;
$$;

create trigger audit_tournaments after insert or update or delete on public.tournaments
  for each row execute function public.audit_row_change('id');
create trigger audit_tournament_matches after insert or update or delete on public.tournament_matches
  for each row execute function public.audit_row_change('id');
create trigger audit_match_disputes after insert or update or delete on public.match_disputes
  for each row execute function public.audit_row_change('id');
create trigger audit_xp_missions after insert or update or delete on public.xp_missions
  for each row execute function public.audit_row_change('id');

-- -------------------------------------------------------------------------------------
-- Row Level Security
-- -------------------------------------------------------------------------------------
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invite_codes enable row level security;
alter table public.lfg_posts enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_registrations enable row level security;
alter table public.tournament_matches enable row level security;
alter table public.match_disputes enable row level security;
alter table public.xp_missions enable row level security;
alter table public.user_mission_progress enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;

-- Teams and rosters are public; every change goes through the team RPCs.
create policy "teams: public read live" on public.teams for select to anon, authenticated
  using (deleted_at is null or public.is_admin());
create policy "teams: admin moderate" on public.teams for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "team_members: public read" on public.team_members for select to anon, authenticated
  using (exists (select 1 from public.teams t where t.id = team_id and (t.deleted_at is null or public.is_admin())));
create policy "team_invite_codes: members read" on public.team_invite_codes for select to authenticated
  using (public.is_team_member(team_id, (select auth.uid())) or public.is_admin());

-- LFG: signed-in players browse live posts; owners manage their own (trigger enforces the rest).
create policy "lfg_posts: read live" on public.lfg_posts for select to authenticated
  using ((deleted_at is null and expires_at > now()) or user_id = (select auth.uid()) or public.is_admin());
create policy "lfg_posts: insert own" on public.lfg_posts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "lfg_posts: update own" on public.lfg_posts for update to authenticated
  using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());
create policy "lfg_posts: delete own" on public.lfg_posts for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- Tournaments: public once out of draft; admins manage.
create policy "tournaments: public read" on public.tournaments for select to anon, authenticated
  using ((status <> 'draft' and deleted_at is null) or public.is_admin());
create policy "tournaments: admin insert" on public.tournaments for insert to authenticated
  with check (public.is_admin());
create policy "tournaments: admin update" on public.tournaments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "tournaments: admin delete" on public.tournaments for delete to authenticated
  using (public.is_admin());

create policy "tournament_registrations: public read" on public.tournament_registrations for select to anon, authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and ((t.status <> 'draft' and t.deleted_at is null) or public.is_admin())));
create policy "tournament_registrations: admin manage" on public.tournament_registrations for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "tournament_matches: public read" on public.tournament_matches for select to anon, authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and ((t.status <> 'draft' and t.deleted_at is null) or public.is_admin())));
-- Admins may (re)schedule matches directly; results always go through the RPCs.
create policy "tournament_matches: admin schedule" on public.tournament_matches for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "match_disputes: parties and admins read" on public.match_disputes for select to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.tournament_matches m
      join public.tournament_registrations r on r.id in (m.participant_a, m.participant_b)
      where m.id = match_id and r.user_id = (select auth.uid())
    )
  );
create policy "match_disputes: admin update" on public.match_disputes for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "xp_missions: public read active" on public.xp_missions for select to anon, authenticated
  using (is_active or public.is_admin());
create policy "xp_missions: admin insert" on public.xp_missions for insert to authenticated with check (public.is_admin());
create policy "xp_missions: admin update" on public.xp_missions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "xp_missions: admin delete" on public.xp_missions for delete to authenticated using (public.is_admin());

create policy "user_mission_progress: read own" on public.user_mission_progress for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "support_tickets: read own or staff" on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "support_tickets: open own" on public.support_tickets for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "support_tickets: staff update" on public.support_tickets for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "support_ticket_messages: read own ticket or staff" on public.support_ticket_messages for select to authenticated
  using (public.is_admin() or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid())));
create policy "support_ticket_messages: write own ticket or staff" on public.support_ticket_messages for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (public.is_admin() or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid())))
  );

-- Belt and braces: competitive state has no client write path at all.
revoke insert, update, delete on public.team_members, public.team_invite_codes, public.tournament_registrations,
  public.match_disputes, public.user_mission_progress from anon;
revoke insert, delete on public.team_members, public.team_invite_codes, public.tournament_registrations,
  public.tournament_matches, public.match_disputes, public.user_mission_progress from authenticated;

-- -------------------------------------------------------------------------------------
-- Function privileges: helpers internal, RPCs for signed-in users only
-- -------------------------------------------------------------------------------------
revoke all on function public.new_invite_code() from public, anon, authenticated;
revoke all on function public.active_verification(uuid) from public, anon, authenticated;
revoke all on function public.team_locked_in_tournament(uuid) from public, anon, authenticated;
revoke all on function public.match_side_of(public.tournament_matches, uuid) from public, anon, authenticated;
revoke all on function public.advance_match_winner(uuid) from public, anon, authenticated;
revoke all on function public.bump_mission_progress(uuid, text) from public, anon, authenticated;
revoke all on function public.lfg_posts_guard() from public, anon, authenticated;
revoke all on function public.support_tickets_guard() from public, anon, authenticated;
revoke all on function public.support_messages_guard() from public, anon, authenticated;

revoke all on function public.has_active_verification(uuid) from public, anon;
grant execute on function public.has_active_verification(uuid) to authenticated;
revoke all on function public.is_team_member(uuid, uuid) from public, anon;
grant execute on function public.is_team_member(uuid, uuid) to authenticated;
revoke all on function public.is_team_captain(uuid, uuid) from public, anon;
grant execute on function public.is_team_captain(uuid, uuid) to authenticated;
revoke all on function public.mission_period_key(text, timestamptz) from public;
grant execute on function public.mission_period_key(text, timestamptz) to anon, authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'create_team(text, text, text)', 'update_team(uuid, text, text, text, text)', 'join_team(text)',
    'leave_team(uuid)', 'remove_team_member(uuid, uuid)', 'transfer_team_captain(uuid, uuid)',
    'regenerate_team_invite(uuid)', 'disband_team(uuid)',
    'register_for_tournament(uuid, uuid)', 'withdraw_registration(uuid)',
    'generate_tournament_bracket(uuid)', 'report_match_result(uuid, uuid, smallint, smallint, text)',
    'confirm_match_result(uuid)', 'dispute_match_result(uuid, text, text)',
    'admin_resolve_match(uuid, uuid, smallint, smallint, text)', 'finalize_stale_match_reports(integer)',
    'record_mission_event(text)', 'claim_mission_reward(uuid)', 'close_my_ticket(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
