import { challengeError, parseChallenge, type ChallengeError, type LiveChallenge } from '@/domain/community/challenge';
import { getSupabaseClient } from '@/lib/supabase';

export class ChallengeFailure extends Error {
  constructor(readonly code: ChallengeError) {
    super(code);
    this.name = 'ChallengeFailure';
  }
}

export async function fetchChallenge(): Promise<LiveChallenge | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_live_challenge');
  if (error) throw new ChallengeFailure(challengeError(error));
  return parseChallenge(data);
}
/** `choice` counts from 1. The server decides whether it is in time and who wins. */
export async function answerChallenge(id: string, choice: number): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new ChallengeFailure('offline');
  const { error } = await supabase.rpc('answer_live_challenge', { p_id: id, p_choice: choice });
  if (error) throw new ChallengeFailure(challengeError(error));
}
