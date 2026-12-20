import { mapMatchOpsError, parseMyMatchState, type MatchOpsError, type MyMatchState } from '@/domain/tournaments/matchOps';
import { getSupabaseClient } from '@/lib/supabase';

export class MatchOpsFailure extends Error {
  constructor(readonly code: MatchOpsError) {
    super(code);
    this.name = 'MatchOpsFailure';
  }
}

function client() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new MatchOpsFailure('offline');
  return supabase;
}

export async function fetchMyMatchState(tournamentId: string): Promise<MyMatchState | null> {
  const { data, error } = await client().rpc('get_my_match_state', { p_tournament_id: tournamentId });
  if (error) throw new MatchOpsFailure(mapMatchOpsError(error));
  return parseMyMatchState(data);
}

export async function checkInMatch(matchId: string): Promise<void> {
  const { error } = await client().rpc('check_in_match', { p_match_id: matchId });
  if (error) throw new MatchOpsFailure(mapMatchOpsError(error));
}

export async function requestReschedule(matchId: string, proposedAt: Date, note?: string): Promise<void> {
  const { error } = await client().rpc('request_reschedule', {
    p_match_id: matchId,
    p_proposed_at: proposedAt.toISOString(),
    p_note: note?.trim() ? note.trim() : null,
  });
  if (error) throw new MatchOpsFailure(mapMatchOpsError(error));
}

export async function respondReschedule(requestId: string, accept: boolean): Promise<void> {
  const { error } = await client().rpc('respond_reschedule', { p_request_id: requestId, p_accept: accept });
  if (error) throw new MatchOpsFailure(mapMatchOpsError(error));
}

export async function cancelReschedule(requestId: string): Promise<void> {
  const { error } = await client().rpc('cancel_reschedule', { p_request_id: requestId });
  if (error) throw new MatchOpsFailure(mapMatchOpsError(error));
}

export async function withdrawFromRunningTournament(tournamentId: string): Promise<number> {
  const { data, error } = await client().rpc('withdraw_from_running_tournament', { p_tournament_id: tournamentId });
  if (error) throw new MatchOpsFailure(mapMatchOpsError(error));
  return typeof data === 'number' ? data : 0;
}
