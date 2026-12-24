import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Tap } from '@/domain/academy/lasthit';
import { mergeScores, parseScores, type LessonScores } from '@/domain/academy/progress';
import { parseStoredJson } from '@/lib/storedJson';
import { getSupabaseClient } from '@/lib/supabase';

/** Academy progress, trainer and Pro (migration 042). Lessons work offline and for guests. */
const key = (userId: string | null) => `mobapro.academy.scores.v1.${userId ?? 'guest'}`;

function client() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('offline');
  return supabase;
}

async function localScores(userId: string | null): Promise<LessonScores> {
  return parseScores(parseStoredJson<unknown>(await AsyncStorage.getItem(key(userId)).catch(() => null), {}));
}

export async function fetchScores(userId: string | null): Promise<LessonScores> {
  const local = await localScores(userId);
  const supabase = getSupabaseClient();
  if (!userId || !supabase) return local;
  const { data, error } = await supabase.from('academy_progress').select('lesson_slug,score').eq('user_id', userId);
  // Progress on the device is still right when the server cannot be reached.
  if (error) return local;
  const remote = parseScores(Object.fromEntries(((data ?? []) as { lesson_slug: string; score: number }[]).map((r) => [r.lesson_slug, r.score])));
  // Results that were saved offline reach the account on the next visit.
  await Promise.all(Object.entries(local).filter(([slug, score]) => score > (remote[slug] ?? 0)).map(([slug, score]) => supabase.rpc('save_lesson_result', { p_lesson: slug, p_score: score })));
  return mergeScores(local, remote);
}

export async function saveScore(userId: string | null, slug: string, score: number): Promise<void> {
  const merged = mergeScores(await localScores(userId), { [slug]: score });
  await AsyncStorage.setItem(key(userId), JSON.stringify(merged)).catch(() => undefined);
  const supabase = getSupabaseClient();
  if (userId && supabase) await supabase.rpc('save_lesson_result', { p_lesson: slug, p_score: score });
}

/** The server decides who has Pro; without an answer the lessons stay locked. */
export async function fetchPro(userId: string): Promise<{ pro: boolean; until: string | null }> {
  const supabase = client();
  const [ent, admin] = await Promise.all([
    supabase.from('pro_entitlements').select('active_until').eq('user_id', userId).maybeSingle(),
    supabase.rpc('is_admin'),
  ]);
  if (ent.error) throw new Error(ent.error.message);
  const until = ent.data?.active_until ? String(ent.data.active_until) : null;
  const active = until !== null && Date.parse(until) > Date.now();
  return { pro: active || admin.data === true, until: active ? until : null };
}

/** Pro text is kept in memory only: never saved on the phone. The database sends it to Pro players alone. */
export async function fetchPremium(kind: 'lesson' | 'role_plan', slug: string): Promise<Record<string, unknown>> {
  const { data, error } = await client().from('premium_content').select('body').eq('kind', kind).eq('slug', slug).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('not available');
  return data.body as Record<string, unknown>;
}

export async function startRun(): Promise<{ id: string; seed: number }> {
  const { data, error } = await client().rpc('start_training_run');
  const row = (Array.isArray(data) ? data[0] : data) as { id?: string; seed?: number } | null;
  if (error || !row?.id) throw new Error(error?.message ?? 'no run');
  return { id: row.id, seed: Number(row.seed) };
}

export async function finishRun(id: string, taps: Tap[]): Promise<{ gold: number; lastHits: number; record: boolean }> {
  const { data, error } = await client().rpc('finish_training_run', { p_run_id: id, p_taps: taps });
  const row = (Array.isArray(data) ? data[0] : data) as { gold?: number; last_hits?: number; record?: boolean } | null;
  if (error || !row) throw new Error(error?.message ?? 'not saved');
  return { gold: Number(row.gold ?? 0), lastHits: Number(row.last_hits ?? 0), record: row.record === true };
}

export interface TrainingRank {
  rank: number;
  playerNumber: number;
  name: string;
  gold: number;
}

export async function fetchTrainingBoard(limit = 10): Promise<TrainingRank[]> {
  const { data, error } = await client().rpc('get_training_leaderboard', { p_limit: limit });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({ rank: Number(r.rank), playerNumber: Number(r.player_number), name: String(r.display_name ?? ''), gold: Number(r.gold) }));
}

export async function fetchBestRun(userId: string): Promise<number | null> {
  const { data, error } = await client().from('training_runs').select('gold').eq('user_id', userId).not('gold', 'is', null).order('gold', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? Number(data.gold) : null;
}
