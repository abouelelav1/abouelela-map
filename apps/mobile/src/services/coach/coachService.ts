import type { OptionKey } from '@abouelela/shared';

import { parseLessons, type MatchLesson } from '@/domain/coach/lessons';
import { mapCoachError, parseProgress, type CoachErrorCode, type CoachProgress } from '@/domain/coach/progress';
import { getSupabaseClient } from '@/lib/supabase';

/** The coach's server side (migration 048). The app sends choices; grades, levels and prizes come back. */
export class CoachError extends Error {
  constructor(readonly code: CoachErrorCode) {
    super(code);
    this.name = 'CoachError';
  }
}
export interface Prize {
  coins: number;
  xp: number;
}

function client() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new CoachError('offline');
  return supabase;
}
const prize = (raw: unknown): Prize => {
  const r = (raw ?? {}) as Record<string, unknown>;
  return { coins: Number(r.coins) || 0, xp: Number(r.xp) || 0 };
};

export async function submitDecision(scenarioId: string, choice: OptionKey): Promise<Prize> {
  const { data, error } = await client().rpc('submit_coach_decision', { p_scenario: scenarioId, p_choice: choice });
  if (error) throw new CoachError(mapCoachError(error.message));
  return prize(data);
}
export async function submitHeroTest(heroId: string, answers: Record<string, OptionKey>): Promise<Prize> {
  const { data, error } = await client().rpc('submit_hero_test', { p_hero: heroId, p_answers: answers });
  if (error) throw new CoachError(mapCoachError(error.message));
  return prize(data);
}

export async function fetchCoachProgress(userId: string): Promise<CoachProgress> {
  const [maps, heroes] = await Promise.all([
    client().from('coach_progress').select('item_key,best_grade').eq('user_id', userId),
    client().from('hero_assessments').select('hero_slug,level,best_score,last_score,weak,attempts').eq('user_id', userId),
  ]);
  const error = maps.error ?? heroes.error;
  if (error) throw new CoachError(mapCoachError(error.message));
  return parseProgress({
    maps: Object.fromEntries((maps.data ?? []).map((r) => [String(r.item_key).replace(/^map:/, ''), r.best_grade])),
    heroes: Object.fromEntries((heroes.data ?? []).map((r) => [r.hero_slug, { level: r.level, best: r.best_score, last: r.last_score, weak: r.weak, attempts: r.attempts }])),
  });
}

export interface PublicHeroLevel {
  heroId: string;
  level: string;
  score: number;
}
export async function fetchPlayerHeroLevels(playerNumber: number): Promise<PublicHeroLevel[]> {
  const { data, error } = await client().rpc('get_player_hero_levels', { p_player_number: playerNumber });
  if (error) throw new CoachError(mapCoachError(error.message));
  return (Array.isArray(data) ? (data as Record<string, unknown>[]) : []).map((r) => ({ heroId: String(r.hero_slug), level: String(r.level), score: Number(r.score) }));
}

/** Approved moments of real matches; with a hero, only those that name him. */
export async function fetchMatchLessons(heroId: string | null, limit: number, offset: number): Promise<MatchLesson[]> {
  const { data, error } = await client().rpc('get_match_lessons', { p_hero: heroId, p_limit: limit, p_offset: offset });
  if (error) throw new CoachError(mapCoachError(error.message));
  return parseLessons(data);
}
