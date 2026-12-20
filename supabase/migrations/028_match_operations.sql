-- =====================================================================================
-- 028: Match operations (ROADMAP 3.2): check-in & no-show forfeits, rescheduling,
--      withdrawal during a running tournament, and tournament referees.
--
--   Check-in / no-show
--   * tournaments.checkin_grace_minutes (default 15). Captains check in from 30 minutes before
--     a scheduled match until the grace period ends.
--   * process_no_shows() (pg_cron, every 5 min): after the grace period, a ready match where only
--     one side checked in is forfeited to that side (score = wins needed – 0, forfeit = true).
--     If neither side checked in, the match is flagged for a referee (needs_referee).
--   Rescheduling
--   * request_reschedule / respond_reschedule / cancel_reschedule: one pending proposal per match,
--     1 hour – 7 days ahead; the opposing captain accepts or declines. Accepting moves the match
--     and clears check-ins.
--   Withdrawal
--   * withdraw_from_running_tournament(tournament): the captain withdraws; the current match is
--     forfeited to the opponent, and a withdrawn side placed later is forfeited automatically.
--   Referees
--   * tournament_referees (admins assign). Referees resolve matches of their tournaments
--     (admin_resolve_match accepts admins or the tournament's referees).
--   All match changes notify the other captain ('match_update', tournaments category).
-- =====================================================================================

alter table public.tournaments
  add column if not exists checkin_grace_minutes smallint not null default 15;
alter table public.tournaments drop constraint if exists tournaments_checkin_grace_check;
alter table public.tournaments add constraint tournaments_checkin_grace_check check (checkin_grace_minutes between 5 and 60);

alter table public.tournament_matches
  add column if not exists check_in_a_at timestamptz,
  add column if not exists check_in_b_at timestamptz,
  add column if not exists forfeit boolean not null default false,
  add column if not exists forfeit_reason text,
  add column if not exists needs_referee boolean not null default false;
alter table public.tournament_matches drop constraint if exists tournament_matches_forfeit_reason_check;
alter table public.tournament_matches add constraint tournament_matches_forfeit_reason_check
  check (forfeit_reason is null or forfeit_reason in ('no_show', 'withdrawn', 'referee'));

-- Notification kind for match changes.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'verification_approved', 'verification_rejected', 'payment_approved', 'payment_rejected',
  'tournament_bracket_ready', 'match_resolved', 'support_reply', 'announcement',
  'gift', 'account_notice', 'tournament_reminder', 'match_update'
));
create or replace function public.notification_category(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind in ('tournament_bracket_ready', 'match_resolved', 'tournament_reminder', 'match_update') then 'tournaments'
    when p_kind in ('support_reply') then 'support'
    when p_kind in ('announcement') then 'announcements'
    when p_kind in ('follow') then 'social'
    else 'account'
  end;
$$;

-- -------------------------------------------------------------------------------------
-- Referees
-- -------------------------------------------------------------------------------------
create table if not exists public.tournament_referees (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);
alter table public.tournament_referees enable row level security;
drop policy if exists "tournament_referees: read" on public.tournament_referees;
create policy "tournament_referees: read" on public.tournament_referees
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists "tournament_referees: admin write" on public.tournament_referees;
create policy "tournament_referees: admin write" on public.tournament_referees
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.is_tournament_referee(p_tournament_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1 from public.tournament_referees r where r.tournament_id = p_tournament_id and r.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_tournament_referee(uuid) from public, anon;
grant execute on function public.is_tournament_referee(uuid) to authenticated;

-- -------------------------------------------------------------------------------------
-- Helpers
-- -------------------------------------------------------------------------------------
create or replace function public._match_notify(p_registration_id uuid, p_match public.tournament_matches, p_ar text, p_en text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, route)
  select r.user_id, 'match_update',
    jsonb_build_object('ar', 'تحديث في ماتشك', 'en', 'Match update'),
    jsonb_build_object('ar', p_ar, 'en', p_en),
    '/tournaments/' || p_match.tournament_id
  from public.tournament_registrations r
  where r.id = p_registration_id;
$$;
revoke all on function public._match_notify(uuid, public.tournament_matches, text, text) from public, anon, authenticated;

-- Completes a match as a forfeit to p_winner (score = wins needed – 0) and advances.
create or replace function public._forfeit_match(p_match_id uuid, p_winner uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.tournament_matches;
  v_wins smallint;
begin
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  if v_m.id is null or v_m.status = 'completed' then
    return;
  end if;
  select ((best_of + 1) / 2)::smallint into v_wins from public.tournaments where id = v_m.tournament_id;
  update public.tournament_matches
    set winner_id = p_winner,
        score_a = case when p_winner = participant_a then v_wins else 0 end,
        score_b = case when p_winner = participant_b then v_wins else 0 end,
        status = 'completed', forfeit = true, forfeit_reason = p_reason, needs_referee = false,
        confirmed_at = now(), updated_at = now()
    where id = p_match_id;
  update public.match_disputes set status = 'dismissed', resolution_note = 'forfeit: ' || p_reason, resolved_at = now()
    where match_id = p_match_id and status = 'open';
  update public.match_reschedule_requests set status = 'cancelled', responded_at = now()
    where match_id = p_match_id and status = 'pending';
  perform public.advance_match_winner(p_match_id);
end;
$$;
revoke all on function public._forfeit_match(uuid, uuid, text) from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Rescheduling
-- -------------------------------------------------------------------------------------
create table if not exists public.match_reschedule_requests (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.tournament_matches (id) on delete cascade,
  requested_by_registration uuid not null references public.tournament_registrations (id) on delete cascade,
  requested_by_user uuid references auth.users (id) on delete set null,
  proposed_at timestamptz not null,
  note text check (note is null or char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create unique index if not exists match_reschedule_one_pending_idx on public.match_reschedule_requests (match_id) where status = 'pending';
alter table public.match_reschedule_requests enable row level security;
drop policy if exists "match_reschedule_requests: participants read" on public.match_reschedule_requests;
create policy "match_reschedule_requests: participants read" on public.match_reschedule_requests
  for select to authenticated using (
    public.is_admin() or exists (
      select 1 from public.tournament_matches m
      join public.tournament_registrations r on r.id in (m.participant_a, m.participant_b)
      where m.id = match_id and r.user_id = (select auth.uid())
    )
  );


create or replace function public.request_reschedule(p_match_id uuid, p_proposed_at timestamptz, p_note text default null)
returns public.match_reschedule_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_m public.tournament_matches;
  v_side text;
  v_reg uuid;
  v_req public.match_reschedule_requests;
begin
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  if v_m.id is null then
    raise exception 'match not found' using errcode = 'no_data_found';
  end if;
  v_side := public.match_side_of(v_m, v_user);
  if v_side is null then
    raise exception 'only a participating captain can reschedule' using errcode = 'insufficient_privilege';
  end if;
  if v_m.status not in ('pending', 'ready') or v_m.participant_a is null or v_m.participant_b is null then
    raise exception 'match cannot be rescheduled now' using errcode = 'check_violation', hint = 'not_reschedulable';
  end if;
  if p_proposed_at < now() + interval '1 hour' or p_proposed_at > now() + interval '7 days' then
    raise exception 'pick a time between 1 hour and 7 days from now' using errcode = 'check_violation', hint = 'bad_time';
  end if;
  if exists (select 1 from public.match_reschedule_requests where match_id = p_match_id and status = 'pending') then
    raise exception 'a reschedule request is already pending' using errcode = 'unique_violation', hint = 'already_pending';
  end if;
  v_reg := case v_side when 'a' then v_m.participant_a else v_m.participant_b end;
  insert into public.match_reschedule_requests (match_id, requested_by_registration, requested_by_user, proposed_at, note)
    values (p_match_id, v_reg, v_user, p_proposed_at, nullif(btrim(coalesce(p_note, '')), ''))
    returning * into v_req;
  perform public._match_notify(
    case v_side when 'a' then v_m.participant_b else v_m.participant_a end, v_m,
    'الخصم طلب تغيير معاد الماتش. افتح البطولة ووافق أو ارفض.',
    'Your opponent asked to reschedule the match. Open the tournament to accept or decline.');
  return v_req;
end;
$$;

create or replace function public.respond_reschedule(p_request_id uuid, p_accept boolean)
returns public.match_reschedule_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_req public.match_reschedule_requests;
  v_m public.tournament_matches;
  v_side text;
  v_reg uuid;
begin
  select * into v_req from public.match_reschedule_requests where id = p_request_id for update;
  if v_req.id is null or v_req.status <> 'pending' then
    raise exception 'request is not pending' using errcode = 'check_violation', hint = 'not_pending';
  end if;
  select * into v_m from public.tournament_matches where id = v_req.match_id for update;
  v_side := public.match_side_of(v_m, v_user);
  v_reg := case v_side when 'a' then v_m.participant_a when 'b' then v_m.participant_b end;
  if v_side is null or v_reg = v_req.requested_by_registration then
    raise exception 'only the opposing captain can respond' using errcode = 'insufficient_privilege';
  end if;
  if p_accept and v_m.status not in ('pending', 'ready') then
    raise exception 'match cannot be rescheduled now' using errcode = 'check_violation', hint = 'not_reschedulable';
  end if;
  update public.match_reschedule_requests
    set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now()
    where id = p_request_id returning * into v_req;
  if p_accept then
    update public.tournament_matches
      set scheduled_at = v_req.proposed_at, check_in_a_at = null, check_in_b_at = null, needs_referee = false, updated_at = now()
      where id = v_m.id;
  end if;
  perform public._match_notify(v_req.requested_by_registration, v_m,
    case when p_accept then 'الخصم وافق على المعاد الجديد للماتش.' else 'الخصم رفض المعاد الجديد. المعاد القديم ثابت.' end,
    case when p_accept then 'Your opponent accepted the new match time.' else 'Your opponent declined; the original time stands.' end);
  return v_req;
end;
$$;

create or replace function public.cancel_reschedule(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.match_reschedule_requests
    set status = 'cancelled', responded_at = now()
    where id = p_request_id and status = 'pending' and requested_by_user = (select auth.uid());
  if not found then
    raise exception 'request not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Check-in and no-shows
-- -------------------------------------------------------------------------------------
create or replace function public.check_in_match(p_match_id uuid)
returns public.tournament_matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_m public.tournament_matches;
  v_side text;
  v_grace smallint;
begin
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  if v_m.id is null then
    raise exception 'match not found' using errcode = 'no_data_found';
  end if;
  v_side := public.match_side_of(v_m, v_user);
  if v_side is null then
    raise exception 'only a participating captain can check in' using errcode = 'insufficient_privilege';
  end if;
  select checkin_grace_minutes into v_grace from public.tournaments where id = v_m.tournament_id;
  if v_m.status <> 'ready' or v_m.scheduled_at is null
     or now() < v_m.scheduled_at - interval '30 minutes'
     or now() > v_m.scheduled_at + make_interval(mins => v_grace) then
    raise exception 'check-in is not open' using errcode = 'check_violation', hint = 'checkin_closed';
  end if;
  if v_side = 'a' then
    update public.tournament_matches set check_in_a_at = coalesce(check_in_a_at, now()), updated_at = now() where id = p_match_id returning * into v_m;
  else
    update public.tournament_matches set check_in_b_at = coalesce(check_in_b_at, now()), updated_at = now() where id = p_match_id returning * into v_m;
  end if;
  return v_m;
end;
$$;

-- Server job: forfeit no-shows after the grace period; flag double no-shows for a referee.
create or replace function public.process_no_shows(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
  v_count integer := 0;
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  for v in
    select m.*, t.checkin_grace_minutes
    from public.tournament_matches m
    join public.tournaments t on t.id = m.tournament_id
    where m.status = 'ready' and m.scheduled_at is not null and not m.needs_referee
      and p_now > m.scheduled_at + make_interval(mins => t.checkin_grace_minutes)
    order by m.round, m.position
  loop
    if v.check_in_a_at is not null and v.check_in_b_at is null then
      perform public._forfeit_match(v.id, v.participant_a, 'no_show');
      perform public._match_notify(v.participant_b, (select m from public.tournament_matches m where m.id = v.id),
        'متعملش Check-in في الوقت، فالماتش اتحسب للخصم.', 'You did not check in on time; the match was forfeited.');
      v_count := v_count + 1;
    elsif v.check_in_b_at is not null and v.check_in_a_at is null then
      perform public._forfeit_match(v.id, v.participant_b, 'no_show');
      perform public._match_notify(v.participant_a, (select m from public.tournament_matches m where m.id = v.id),
        'متعملش Check-in في الوقت، فالماتش اتحسب للخصم.', 'You did not check in on time; the match was forfeited.');
      v_count := v_count + 1;
    elsif v.check_in_a_at is null and v.check_in_b_at is null then
      update public.tournament_matches set needs_referee = true, updated_at = now() where id = v.id;
    end if;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.process_no_shows(timestamptz) from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Withdrawal during a running tournament
-- -------------------------------------------------------------------------------------
create or replace function public.withdraw_from_running_tournament(p_tournament_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_reg public.tournament_registrations;
  v_m public.tournament_matches;
  v_count integer := 0;
begin
  select r.* into v_reg from public.tournament_registrations r
    join public.tournaments t on t.id = r.tournament_id
    where r.tournament_id = p_tournament_id and r.user_id = v_user and r.status = 'registered' and t.status = 'in_progress'
    for update of r;
  if v_reg.id is null then
    raise exception 'no active registration in a running tournament' using errcode = 'check_violation', hint = 'not_running';
  end if;
  update public.tournament_registrations set status = 'withdrawn', updated_at = now() where id = v_reg.id;
  for v_m in
    select * from public.tournament_matches
    where tournament_id = p_tournament_id and status <> 'completed'
      and (participant_a = v_reg.id or participant_b = v_reg.id)
      and participant_a is not null and participant_b is not null
  loop
    perform public._forfeit_match(v_m.id, case when v_m.participant_a = v_reg.id then v_m.participant_b else v_m.participant_a end, 'withdrawn');
    perform public._match_notify(case when v_m.participant_a = v_reg.id then v_m.participant_b else v_m.participant_a end, v_m,
      'الخصم انسحب من البطولة، والماتش اتحسبلك.', 'Your opponent withdrew; you win the match.');
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.withdraw_from_running_tournament(uuid) from public, anon;
grant execute on function public.withdraw_from_running_tournament(uuid) to authenticated;

-- Advancing into a match whose other side already withdrew forfeits it at once.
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
    if v_withdrawn is not null then
      update public.tournament_matches set status = 'ready' where id = v_next.id;
      perform public._forfeit_match(v_next.id, case when v_next.participant_a = v_withdrawn then v_next.participant_b else v_next.participant_a end, 'withdrawn');
    else
      update public.tournament_matches set status = 'ready' where id = v_next.id;
    end if;
  end if;
end;
$$;
revoke all on function public.advance_match_winner(uuid) from public, anon, authenticated;

-- Referees (or admins) resolve matches of their tournament.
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
  select * into v_m from public.tournament_matches where id = p_match_id for update;
  if v_m.id is null then
    raise exception 'match not found' using errcode = 'no_data_found';
  end if;
  if not public.is_tournament_referee(v_m.tournament_id) then
    raise exception 'admins or this tournament''s referees only' using errcode = 'insufficient_privilege';
  end if;
  if v_m.status not in ('ready', 'awaiting_confirmation', 'disputed') then
    raise exception 'match cannot be resolved in its current state' using errcode = 'check_violation';
  end if;
  if p_winner_id is distinct from v_m.participant_a and p_winner_id is distinct from v_m.participant_b then
    raise exception 'winner must be one of the two participants' using errcode = 'check_violation';
  end if;
  update public.tournament_matches
    set winner_id = p_winner_id, score_a = p_score_a, score_b = p_score_b, status = 'completed',
        confirmed_at = now(), needs_referee = false, updated_at = now()
    where id = p_match_id
    returning * into v_m;
  update public.match_disputes
    set status = 'resolved', resolution_note = p_note, resolved_by = (select auth.uid()), resolved_at = now()
    where match_id = p_match_id and status = 'open';
  update public.match_reschedule_requests set status = 'cancelled', responded_at = now()
    where match_id = p_match_id and status = 'pending';
  perform public.advance_match_winner(p_match_id);
  return v_m;
end;
$$;
revoke all on function public.admin_resolve_match(uuid, uuid, smallint, smallint, text) from public, anon;
grant execute on function public.admin_resolve_match(uuid, uuid, smallint, smallint, text) to authenticated;

-- -------------------------------------------------------------------------------------
-- The signed-in captain's current match in a tournament (for the app's "My match" panel)
-- -------------------------------------------------------------------------------------
create or replace function public.get_my_match_state(p_tournament_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_reg public.tournament_registrations;
  v_m public.tournament_matches;
  v_side text;
  v_grace smallint;
  v_req public.match_reschedule_requests;
  v_t public.tournaments;
begin
  if v_user is null then
    return null;
  end if;
  select * into v_t from public.tournaments where id = p_tournament_id;
  select * into v_reg from public.tournament_registrations
    where tournament_id = p_tournament_id and user_id = v_user and status in ('registered', 'withdrawn');
  if v_reg.id is null then
    return null;
  end if;
  select * into v_m from public.tournament_matches
    where tournament_id = p_tournament_id and status <> 'completed' and not is_bye
      and (participant_a = v_reg.id or participant_b = v_reg.id)
    order by round
    limit 1;
  v_grace := v_t.checkin_grace_minutes;
  if v_m.id is not null then
    v_side := case when v_m.participant_a = v_reg.id then 'a' else 'b' end;
    select * into v_req from public.match_reschedule_requests where match_id = v_m.id and status = 'pending';
  end if;
  return jsonb_build_object(
    'registration_status', v_reg.status,
    'tournament_status', v_t.status,
    'can_withdraw', v_reg.status = 'registered' and v_t.status = 'in_progress',
    'match', case when v_m.id is null then null else jsonb_build_object(
      'id', v_m.id,
      'round', v_m.round,
      'status', v_m.status,
      'side', v_side,
      'opponent_registration_id', case v_side when 'a' then v_m.participant_b else v_m.participant_a end,
      'scheduled_at', v_m.scheduled_at,
      'checked_in_me', case v_side when 'a' then v_m.check_in_a_at is not null else v_m.check_in_b_at is not null end,
      'checked_in_opponent', case v_side when 'a' then v_m.check_in_b_at is not null else v_m.check_in_a_at is not null end,
      'checkin_opens_at', v_m.scheduled_at - interval '30 minutes',
      'checkin_closes_at', v_m.scheduled_at + make_interval(mins => v_grace),
      'needs_referee', v_m.needs_referee,
      'reschedule', case when v_req.id is null then null else jsonb_build_object(
        'id', v_req.id, 'proposed_at', v_req.proposed_at, 'note', v_req.note,
        'mine', v_req.requested_by_registration = v_reg.id) end
    ) end
  );
end;
$$;
revoke all on function public.get_my_match_state(uuid) from public, anon;
grant execute on function public.get_my_match_state(uuid) to authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.request_reschedule(uuid, timestamptz, text)',
    'public.respond_reschedule(uuid, boolean)',
    'public.cancel_reschedule(uuid)',
    'public.check_in_match(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'process-no-shows') then
      perform cron.unschedule('process-no-shows');
    end if;
    perform cron.schedule('process-no-shows', '*/5 * * * *', 'select public.process_no_shows()');
  end if;
end;
$$;
