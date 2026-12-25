import type { MatchupEntry, OfficialHeroStats } from './stats';

export interface MetaPick {
  slug: string;
  rank: number;
  winRate: number;
  pickRate: number;
  banRate: number;
}

/** Heroes played in fewer matches than this have a win rate too shaky to call meta. */
export const META_MIN_PICK = 0.005;

/**
 * Meta heroes from official statistics: strength is the win rate above 50%, plus how often players ban
 * the hero (a ban is the clearest sign of a feared hero). A hero must win at least half its matches.
 */
export function metaPicks(board: readonly OfficialHeroStats[], count: number): MetaPick[] {
  return board
    .flatMap((s) => (s.winRate !== null && s.pickRate !== null && s.winRate >= 0.5 && s.pickRate >= META_MIN_PICK ? [{ slug: s.slug, winRate: s.winRate, pickRate: s.pickRate, banRate: s.banRate ?? 0 }] : []))
    .map((s) => ({ ...s, score: (s.winRate - 0.5) * 100 + s.banRate * 10 }))
    .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))
    .slice(0, count)
    .map(({ score: _score, ...s }, i) => ({ ...s, rank: i + 1 }));
}

export const percent = (rate: number | null | undefined, digits = 1): string => (rate === null || rate === undefined ? '—' : `${(rate * 100).toFixed(digits)}%`);

/**
 * How A does against B in official statistics, as a win-rate difference (positive = A is ahead). The
 * source lists only each hero's most striking matchups, so most pairs have none: null, never a guess.
 */
export function officialEdge(a: OfficialHeroStats | null | undefined, b: OfficialHeroStats | null | undefined): number | null {
  if (!a || !b) return null;
  const find = (list: readonly MatchupEntry[], slug: string) => list.find((m) => m.slug === slug)?.delta;
  const forA = find(a.countersTop, b.slug) ?? find(a.countersBottom, b.slug);
  if (forA !== undefined) return forA;
  const forB = find(b.countersTop, a.slug) ?? find(b.countersBottom, a.slug);
  return forB === undefined ? null : -forB;
}
