-- =====================================================================================
-- 022: Security review fixes (ROADMAP 1.7). Findings and reasoning: SECURITY_REVIEW.md
--
--   1. Player RPCs that only make sense for a signed-in user are no longer executable by
--      anon (they already refused guests inside; this removes the surface entirely).
--   2. user_achievements were readable by anyone (exposing every player's internal user id).
--      Now: own rows or admins. Public cards read achievements through get_player_card().
--   3. A player could rewrite the title / body / route of their own notifications (the
--      "mark read" policy allowed any column). Players may now change read_at only.
-- =====================================================================================

-- 1. Signed-in-only RPCs ---------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.create_team(text, text, text)',
    'public.update_team(uuid, text, text, text, text)',
    'public.join_team(text)',
    'public.leave_team(uuid)',
    'public.remove_team_member(uuid, uuid)',
    'public.transfer_team_captain(uuid, uuid)',
    'public.regenerate_team_invite(uuid)',
    'public.disband_team(uuid)',
    'public.register_for_tournament(uuid, uuid)',
    'public.withdraw_registration(uuid)',
    'public.generate_tournament_bracket(uuid)',
    'public.report_match_result(uuid, uuid, smallint, smallint, text)',
    'public.confirm_match_result(uuid)',
    'public.dispute_match_result(uuid, text, text)',
    'public.admin_resolve_match(uuid, uuid, smallint, smallint, text)',
    'public.finalize_stale_match_reports(integer)',
    'public.record_mission_event(text)',
    'public.claim_mission_reward(uuid)',
    'public.close_my_ticket(uuid)'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke all on function %s from public, anon', f);
      execute format('grant execute on function %s to authenticated', f);
    end if;
  end loop;
end;
$$;

-- 2. Achievements: own rows or admins -------------------------------------------------
drop policy if exists "user_achievements: public read" on public.user_achievements;
drop policy if exists "user_achievements: own or admin read" on public.user_achievements;
create policy "user_achievements: own or admin read" on public.user_achievements
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- 3. Notifications: players may only mark as read -------------------------------------
create or replace function public.notifications_player_update_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if new.user_id is distinct from old.user_id
     or new.kind is distinct from old.kind
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.route is distinct from old.route
     or new.push_sent_at is distinct from old.push_sent_at
     or new.created_at is distinct from old.created_at then
    raise exception 'only read status can be changed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
drop trigger if exists notifications_player_update_guard_trg on public.notifications;
create trigger notifications_player_update_guard_trg
  before update on public.notifications
  for each row execute function public.notifications_player_update_guard();
