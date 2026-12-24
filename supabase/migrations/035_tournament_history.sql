-- =====================================================================================
-- 035: Results log and verification (ROADMAP 3.3)
--
--   tournament_events — append-only history written only by triggers, so every path is recorded
--   (captain RPCs, referee decisions, the no-show job, withdrawals, direct admin scheduling):
--     match:       reported, confirmed, auto_confirmed, disputed, resolved, forfeited, scheduled, needs_referee
--     tournament:  status_changed, registered, withdrawn, disqualified
--   get_tournament_history() — public timeline. Dispute reasons, referee notes and screenshot paths are
--     returned only to the two captains, the tournament's referees and admins.
--   Evidence — the opposing captain can open the screenshot before confirming, and referees who are not
--     admins can read the screenshots and disputes of their own tournaments. Before this, only the
--     uploader and admins could.
--   admin_resolve_match keeps the referee's note even when there was no dispute (it used to be dropped).
-- =====================================================================================

create table public.tournament_events (
  id bigint generated always as identity primary key,
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  match_id uuid references public.tournament_matches (id) on delete cascade,
  registration_id uuid references public.tournament_registrations (id) on delete set null,
  kind text not null check (kind in (
    'reported', 'confirmed', 'auto_confirmed', 'disputed', 'resolved', 'forfeited', 'completed',
    'scheduled', 'needs_referee', 'status_changed', 'registered', 'withdrawn', 'disqualified'
  )),
  actor_id uuid references auth.users (id) on delete set null,
  actor_role text not null check (actor_role in ('side_a', 'side_b', 'player', 'referee', 'system')),
  data jsonb not null default '{}'::jsonb,
  -- Rebuilt from the match row by this migration; earlier steps of that match are unknown.
  backfilled boolean not null default false,
  created_at timestamptz not null default now()
);
create index tournament_events_tournament_idx on public.tournament_events (tournament_id, id desc);
create index tournament_events_match_idx on public.tournament_events (match_id, id desc) where match_id is not null;

alter table public.tournament_events enable row level security;
-- Direct reads are for referees and admins; everyone else uses get_tournament_history().
create policy "tournament_events: referees read" on public.tournament_events for select to authenticated
  using (public.is_tournament_referee(tournament_id));
revoke all on public.tournament_events from anon, authenticated;
grant select on public.tournament_events to authenticated;

-- -------------------------------------------------------------------------------------
-- Writers (triggers only)
-- -------------------------------------------------------------------------------------
create or replace function public.log_match_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_side text := public.match_side_of(new, v_uid);
  v_side_role text := case v_side when 'a' then 'side_a' when 'b' then 'side_b' end;
  v_staff_role text := case when v_uid is not null and public.is_tournament_referee(new.tournament_id) then 'referee' else 'system' end;
  v_side_reg uuid := case v_side when 'a' then new.participant_a when 'b' then new.participant_b end;
  v_score jsonb := jsonb_build_object('winner_id', new.winner_id, 'score_a', new.score_a, 'score_b', new.score_b);
  v_same boolean := new.winner_id is not distinct from old.winner_id
    and new.score_a is not distinct from old.score_a and new.score_b is not distinct from old.score_b;
  v_kind text;
  v_role text;
  v_data jsonb := '{}'::jsonb;
begin
  if new.status is distinct from old.status then
    if new.status = 'awaiting_confirmation' then
      v_kind := 'reported';
      v_role := coalesce(v_side_role, v_staff_role);
      v_data := v_score || jsonb_build_object('evidence_path', new.evidence_path);
    elsif new.status = 'disputed' then
      v_kind := 'disputed';
      v_role := coalesce(v_side_role, v_staff_role);
    elsif new.status = 'completed' and not new.is_bye then
      if new.forfeit then
        v_kind := 'forfeited';
        v_role := coalesce(v_side_role, v_staff_role);
        v_data := v_score || jsonb_build_object('reason', new.forfeit_reason);
      elsif old.status = 'awaiting_confirmation' and v_same and v_side_reg is not null
            and v_side_reg is distinct from new.reported_by_registration then
        v_kind := 'confirmed';
        v_role := v_side_role;
        v_data := v_score;
      elsif old.status = 'awaiting_confirmation' and v_same and v_uid is null then
        v_kind := 'auto_confirmed';
        v_role := 'system';
        v_data := v_score;
      else
        v_kind := 'resolved';
        v_role := v_staff_role;
        v_data := v_score || jsonb_strip_nulls(jsonb_build_object(
          'note', nullif(btrim(coalesce(current_setting('moba.referee_note', true), '')), ''),
          'previous', case when old.score_a is not null then
            jsonb_build_object('winner_id', old.winner_id, 'score_a', old.score_a, 'score_b', old.score_b) end
        ));
      end if;
    end if;
    if v_kind is not null then
      insert into public.tournament_events (tournament_id, match_id, kind, actor_id, actor_role, data)
      values (new.tournament_id, new.id, v_kind, v_uid, v_role, v_data);
    end if;
  end if;

  if new.scheduled_at is distinct from old.scheduled_at then
    insert into public.tournament_events (tournament_id, match_id, kind, actor_id, actor_role, data)
    values (new.tournament_id, new.id, 'scheduled', v_uid, coalesce(v_side_role, v_staff_role),
      jsonb_build_object('from', old.scheduled_at, 'to', new.scheduled_at));
  end if;

  if new.needs_referee and not old.needs_referee then
    insert into public.tournament_events (tournament_id, match_id, kind, actor_id, actor_role)
    values (new.tournament_id, new.id, 'needs_referee', v_uid, v_staff_role);
  end if;
  return null;
end;
$$;
create trigger tournament_matches_log_event after update on public.tournament_matches
  for each row execute function public.log_match_event();

create or replace function public.log_tournament_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.tournament_events (tournament_id, kind, actor_id, actor_role, data)
  values (new.id, 'status_changed', (select auth.uid()), case when public.is_admin() then 'referee' else 'system' end,
    jsonb_build_object('from', old.status, 'to', new.status));
  return null;
end;
$$;
create trigger tournaments_log_status_event after update of status on public.tournaments
  for each row when (old.status is distinct from new.status) execute function public.log_tournament_status_event();

create or replace function public.log_registration_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if new.status not in ('registered', 'withdrawn', 'disqualified')
     or (tg_op = 'UPDATE' and new.status is not distinct from old.status) then
    return null;
  end if;
  insert into public.tournament_events (tournament_id, registration_id, kind, actor_id, actor_role)
  values (new.tournament_id, new.id, new.status, v_uid,
    case when v_uid = new.user_id then 'player' when public.is_admin() then 'referee' else 'system' end);
  return null;
end;
$$;
create trigger tournament_registrations_log_event after insert or update of status on public.tournament_registrations
  for each row execute function public.log_registration_event();

revoke all on function public.log_match_event() from public, anon, authenticated;
revoke all on function public.log_tournament_status_event() from public, anon, authenticated;
revoke all on function public.log_registration_event() from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Referee decision: same rules as 028, plus the note is handed to the history trigger.
-- -------------------------------------------------------------------------------------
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
  perform set_config('moba.referee_note', left(coalesce(p_note, ''), 500), true);
  update public.tournament_matches
    set winner_id = p_winner_id, score_a = p_score_a, score_b = p_score_b, status = 'completed',
        confirmed_at = now(), needs_referee = false, updated_at = now()
    where id = p_match_id
    returning * into v_m;
  -- Cleared before advancing: the next match must not inherit this note.
  perform set_config('moba.referee_note', '', true);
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
-- Reading the history
-- -------------------------------------------------------------------------------------
create or replace function public.get_tournament_history(
  p_tournament_id uuid, p_match_id uuid default null, p_limit integer default 50, p_before bigint default null
)
returns table (
  id bigint, match_id uuid, registration_id uuid, kind text, actor_role text, data jsonb,
  reason text, backfilled boolean, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.match_id, e.registration_id, e.kind, e.actor_role,
    case when p.allowed then e.data || jsonb_strip_nulls(jsonb_build_object('evidence_path', d.evidence_path))
         else e.data - 'note' - 'evidence_path' end,
    case when p.allowed then d.reason end,
    e.backfilled, e.created_at
  from public.tournament_events e
  join public.tournaments t on t.id = e.tournament_id
    and ((t.status <> 'draft' and t.deleted_at is null) or public.is_admin())
  left join public.tournament_matches m on m.id = e.match_id
  -- The dispute row is written in the same transaction as its event, so the timestamps are equal.
  left join public.match_disputes d on e.kind = 'disputed' and d.match_id = e.match_id and d.created_at = e.created_at
  cross join lateral (
    select (select auth.uid()) is not null and (
      public.is_tournament_referee(e.tournament_id)
      or exists (select 1 from public.tournament_registrations r
        where r.id in (m.participant_a, m.participant_b) and r.user_id = (select auth.uid()))
    ) as allowed
  ) p
  where e.tournament_id = p_tournament_id
    and (p_match_id is null or e.match_id = p_match_id)
    and (p_before is null or e.id < p_before)
  order by e.created_at desc, e.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.get_tournament_history(uuid, uuid, integer, bigint) from public;
grant execute on function public.get_tournament_history(uuid, uuid, integer, bigint) to anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Evidence and disputes: the two captains and the tournament's referees
-- -------------------------------------------------------------------------------------
create index tournament_matches_evidence_idx on public.tournament_matches (evidence_path) where evidence_path is not null;
create index match_disputes_evidence_idx on public.match_disputes (evidence_path) where evidence_path is not null;

create or replace function public.can_view_match_evidence(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tournament_matches m
    where (m.evidence_path = p_path
        or m.id in (select d.match_id from public.match_disputes d where d.evidence_path = p_path))
      and (public.is_tournament_referee(m.tournament_id)
        or exists (select 1 from public.tournament_registrations r
          where r.id in (m.participant_a, m.participant_b) and r.user_id = (select auth.uid())))
  );
$$;
revoke all on function public.can_view_match_evidence(text) from public, anon;
grant execute on function public.can_view_match_evidence(text) to authenticated;

drop policy if exists "match evidence: captains and referees read" on storage.objects;
create policy "match evidence: captains and referees read" on storage.objects for select to authenticated
  using (bucket_id = 'match-evidence' and public.can_view_match_evidence(name));

create policy "match_disputes: referees read" on public.match_disputes for select to authenticated
  using (exists (select 1 from public.tournament_matches m where m.id = match_id and public.is_tournament_referee(m.tournament_id)));

-- -------------------------------------------------------------------------------------
-- What can be rebuilt for matches played before this migration
-- -------------------------------------------------------------------------------------
insert into public.tournament_events (tournament_id, match_id, kind, actor_role, data, backfilled, created_at)
select * from (
  select m.tournament_id, m.id, 'reported', case when m.reported_by_registration = m.participant_a then 'side_a' else 'side_b' end,
    jsonb_build_object('evidence_path', m.evidence_path), true, m.reported_at as at
  from public.tournament_matches m where m.reported_at is not null and m.reported_by_registration is not null
  union all
  select m.tournament_id, m.id, 'disputed', case when d.raised_by_registration = m.participant_a then 'side_a' else 'side_b' end,
    '{}'::jsonb, true, d.created_at
  from public.match_disputes d join public.tournament_matches m on m.id = d.match_id
  union all
  select m.tournament_id, m.id, case when m.forfeit then 'forfeited' else 'completed' end, 'system',
    jsonb_strip_nulls(jsonb_build_object('winner_id', m.winner_id, 'score_a', m.score_a, 'score_b', m.score_b, 'reason', m.forfeit_reason)),
    true, m.confirmed_at
  from public.tournament_matches m where m.status = 'completed' and not m.is_bye and m.confirmed_at is not null
) old
order by at;
