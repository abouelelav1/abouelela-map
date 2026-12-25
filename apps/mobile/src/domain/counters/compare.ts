import type { Hero, HeroCounter, HeroRatings } from '@abouelela/shared';

export const RATING_KEYS = ['durability', 'offense', 'control', 'mobility', 'support'] as const satisfies readonly (keyof HeroRatings)[];
export type RatingKey = (typeof RATING_KEYS)[number];

export interface RatingDiff {
  key: RatingKey;
  a: number;
  b: number;
  /** a − b; positive = hero A is stronger in this stat. */
  delta: number;
}

export interface HeadToHead {
  /** Editorial counter entry where A counters B (`heroId` = B, `counterHeroId` = A). */
  aCountersB: HeroCounter | null;
  bCountersA: HeroCounter | null;
}

export type MatchupVerdict =
  | { kind: 'a_favoured'; margin: number }
  | { kind: 'b_favoured'; margin: number }
  | { kind: 'even' }
  | { kind: 'no_data' };

export interface HeroComparison {
  /** Only stats rated for both heroes. */
  ratings: RatingDiff[];
  headToHead: HeadToHead;
  sharedRoles: Hero['roles'];
  sharedLanes: Hero['lanes'];
  verdict: MatchupVerdict;
  /** Stats where one hero leads by at least 15 points — used for the "edges" summary. */
  edges: { a: RatingKey[]; b: RatingKey[] };
}

const EDGE = 15;

/** Finds the editorial counter entry where `counterHero` counters `target`. */
export function findCounter(counters: readonly HeroCounter[], target: string, counterHero: string): HeroCounter | null {
  return counters.find((c) => c.heroId === target && c.counterHeroId === counterHero) ?? null;
}

/**
 * Side-by-side comparison of two heroes from editorial data only. The verdict is driven by the
 * editorial head-to-head counter entries; without any, it reports `no_data` rather than guessing.
 */
export function compareHeroes(a: Hero, b: Hero, counters: readonly HeroCounter[]): HeroComparison {
  // A stat that is not rated for both heroes is left out: showing it as 0 would be a false claim.
  const ratings = RATING_KEYS.flatMap((key) => {
    const va = a.ratings[key];
    const vb = b.ratings[key];
    return va === null || vb === null ? [] : [{ key, a: va, b: vb, delta: va - vb }];
  });
  const aCountersB = findCounter(counters, b.id, a.id);
  const bCountersA = findCounter(counters, a.id, b.id);

  let verdict: MatchupVerdict;
  if (!aCountersB && !bCountersA) verdict = { kind: 'no_data' };
  else {
    const margin = (aCountersB?.effectiveness ?? 0) - (bCountersA?.effectiveness ?? 0);
    if (Math.abs(margin) < 10) verdict = { kind: 'even' };
    else verdict = margin > 0 ? { kind: 'a_favoured', margin } : { kind: 'b_favoured', margin: -margin };
  }

  return {
    ratings,
    headToHead: { aCountersB, bCountersA },
    sharedRoles: a.roles.filter((r) => b.roles.includes(r)),
    sharedLanes: a.lanes.filter((l) => b.lanes.includes(l)),
    verdict,
    edges: {
      a: ratings.filter((r) => r.delta >= EDGE).map((r) => r.key),
      b: ratings.filter((r) => r.delta <= -EDGE).map((r) => r.key),
    },
  };
}

/** Effectiveness tier used for colour + label on counter cards. */
export function effectivenessTier(value: number): 'hard' | 'strong' | 'soft' {
  if (value >= 80) return 'hard';
  if (value >= 65) return 'strong';
  return 'soft';
}
