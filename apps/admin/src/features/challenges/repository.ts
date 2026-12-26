import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

export interface ChallengeRow {
  id: string;
  question: string;
  options: string[];
  coins: number;
  closes_at: string;
  status: 'open' | 'settled' | 'cancelled';
  correct: number | null;
  winners: number | null;
  created_at: string;
}
/** The last twenty, and how many chose each answer of the open one. */
export async function loadChallenges(db: SupabaseClient): Promise<Result<{ rows: ChallengeRow[]; counts: number[] }>> {
  const { data, error } = await db.from('live_challenges').select('id,question,options,coins,closes_at,status,correct,winners,created_at').order('created_at', { ascending: false }).limit(20);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const rows = (data ?? []) as ChallengeRow[];
  const open = rows.find((r) => r.status === 'open');
  const counts = open
    ? await Promise.all(open.options.map(async (_, i) => (await db.from('live_challenge_answers').select('user_id', { count: 'exact', head: true }).eq('challenge_id', open.id).eq('choice', i + 1)).count ?? 0))
    : [];
  return ok({ rows, counts });
}

type Outcome = { ok: true } | { ok: false; error: string };
async function call(db: SupabaseClient, name: string, params: Record<string, unknown>): Promise<Outcome> {
  const { error } = await db.rpc(name, params);
  if (!error) return { ok: true };
  return { ok: false, error: error.hint || (error.code === 'P0002' ? 'not_found' : (mapDbError(error) ?? 'unknown')) };
}
export const openChallenge = (db: SupabaseClient, c: { question: string; options: string[]; coins: number; minutes: number }) =>
  call(db, 'admin_open_live_challenge', { p_question: c.question, p_options: c.options, p_coins: c.coins, p_minutes: c.minutes });
export const endChallenge = (db: SupabaseClient, id: string, correct: number | null) => call(db, 'admin_end_live_challenge', { p_id: id, p_correct: correct });
