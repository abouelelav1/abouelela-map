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

/** Points of win rate above 50%, plus how often players ban the hero. */
const strength = (winRate: number, banRate: number) => (winRate - 0.5) * 100 + banRate * 10;

/**
 * Meta heroes from official statistics: strength is the win rate above 50%, plus how often players ban
 * the hero (a ban is the clearest sign of a feared hero). A hero must win at least half its matches.
 */
export function metaPicks(board: readonly OfficialHeroStats[], count: number): MetaPick[] {
  return board
    .flatMap((s) => (s.winRate !== null && s.pickRate !== null && s.winRate >= 0.5 && s.pickRate >= META_MIN_PICK ? [{ slug: s.slug, winRate: s.winRate, pickRate: s.pickRate, banRate: s.banRate ?? 0 }] : []))
    .map((s) => ({ ...s, score: strength(s.winRate, s.banRate) }))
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

export const LIVE_TIERS = ['S', 'A', 'B', 'C', 'D'] as const;
export type LiveTier = (typeof LIVE_TIERS)[number];
export interface TierRow extends MetaPick {
  tier: LiveTier;
}
/** The share of heroes in each tier, best first: the top 10% are S, the next 20% are A, and so on. */
const TIER_SHARE: readonly [LiveTier, number][] = [['S', 0.1], ['A', 0.3], ['B', 0.6], ['C', 0.85], ['D', 1]];

/**
 * Our own ordering of the official numbers, by the same strength as `metaPicks`. The game publishes rates,
 * not tiers. Heroes with too few matches are listed apart instead of being guessed.
 */
export function liveTiers(board: readonly OfficialHeroStats[]): { rows: TierRow[]; tooFew: string[] } {
  const tooFew: string[] = [];
  const ranked: Omit<MetaPick, 'rank'>[] = [];
  for (const s of board) {
    if (s.winRate === null || s.pickRate === null || s.pickRate < META_MIN_PICK) tooFew.push(s.slug);
    else ranked.push({ slug: s.slug, winRate: s.winRate, pickRate: s.pickRate, banRate: s.banRate ?? 0 });
  }
  ranked.sort((a, b) => strength(b.winRate, b.banRate) - strength(a.winRate, a.banRate) || a.slug.localeCompare(b.slug));
  const tierAt = (i: number) => TIER_SHARE.find(([, upTo]) => i < Math.ceil(ranked.length * upTo))?.[0] ?? 'D';
  return { rows: ranked.map((s, i) => ({ ...s, rank: i + 1, tier: tierAt(i) })), tooFew: tooFew.sort() };
}
