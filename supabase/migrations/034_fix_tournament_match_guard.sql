-- =====================================================================================
-- MOBA PRO — Migration 034:
--   Repair the 014 tournament_matches direct-update guard.
--
--   The guard was declared SECURITY DEFINER, so `current_user` inside it was always the
--   function owner ('postgres') — never 'authenticated'. Its only bypass test,
--   `current_user <> 'authenticated'`, therefore matched every call, including direct
--   client UPDATEs, and the trigger never rejected anything. An admin could write
--   winner_id / score_a / score_b / status / next_match_id straight onto a match row,
--   defeating the "results only via audited RPCs" rule that 014 and the 010
--   admin-schedule policy were written to enforce.
--
--   Recreating the function as invoker-rights makes the check work: a direct authenticated
--   UPDATE is judged by its own role, while the SECURITY DEFINER match RPCs
--   (report_match_result, confirm_match_result, admin_resolve_match, …) run as the table
--   owner and still bypass it, exactly as 014 intended.
-- =====================================================================================

create or replace function public.tournament_matches_direct_update_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- SECURITY DEFINER match RPCs run as the table owner (not 'authenticated'); allow them.
  if current_user <> 'authenticated' then
    return new;
  end if;

  if new.tournament_id is distinct from old.tournament_id
     or new.round is distinct from old.round
     or new.position is distinct from old.position
     or new.participant_a is distinct from old.participant_a
     or new.participant_b is distinct from old.participant_b
     or new.score_a is distinct from old.score_a
     or new.score_b is distinct from old.score_b
     or new.winner_id is distinct from old.winner_id
     or new.status is distinct from old.status
     or new.next_match_id is distinct from old.next_match_id
     or new.next_slot is distinct from old.next_slot
     or new.confirmed_at is distinct from old.confirmed_at then
    raise exception 'match outcomes must be updated via audited match RPCs; direct update only supports scheduled_at'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

-- CREATE OR REPLACE preserves the 014 revoke, but restate it so a repaired database and a
-- fresh apply agree: the trigger (running as the table owner) is the only caller.
revoke all on function public.tournament_matches_direct_update_guard() from public, anon, authenticated;
