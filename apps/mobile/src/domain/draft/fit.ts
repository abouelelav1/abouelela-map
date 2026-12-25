import type { Hero } from '@abouelela/shared';

import { traitsOf, type Clause } from './tactics';
import type { Job } from './traits';

/**
 * The engine scores a hero who neither helps nor hurts 38 of 99, which reads like a bad mark. This puts
 * that neutral point at 60% and keeps the order. It is our own estimate, never a win rate.
 */
const CURVE: readonly [score: number, percent: number][] = [[5, 10], [38, 60], [62, 80], [99, 98]];
export function fitPercent(score: number): number {
  const s = Math.min(99, Math.max(5, score));
  const i = CURVE.findIndex(([at]) => s <= at);
  const [x1, y1] = CURVE[Math.max(1, i)]!;
  const [x0, y0] = CURVE[Math.max(1, i) - 1]!;
  return Math.round(y0 + ((s - x0) / (x1 - x0)) * (y1 - y0));
}

export const FIT_TAGS = ['engage', 'cc', 'peel', 'front', 'heal', 'burst', 'dps', 'dive', 'poke', 'push', 'shred', 'mobile', 'magic', 'late'] as const;
export type FitTag = (typeof FIT_TAGS)[number];

const OF_JOB: Partial<Record<Job, FitTag>> = {
  engage: 'engage', aoe: 'cc', lock: 'cc', cc: 'cc', peel: 'peel', cleanse: 'peel', front: 'front', heal: 'heal', burst: 'burst', dps: 'dps', carry: 'dps', dive: 'dive', poke: 'poke', splash: 'poke', push: 'push', shred: 'shred', mobile: 'mobile',
};
const OF_CLAUSE = (c: Clause): FitTag | undefined => {
  if (c.kind === 'need') return c.need === 'scaling' ? 'late' : c.need === 'physical' ? 'dps' : c.need;
  if (c.kind === 'protect') return 'peel';
  if (c.kind === 'lock_mobile') return 'cc';
  if (c.kind === 'reach') return 'dive';
  if (c.kind === 'shred') return 'shred';
  if (c.kind === 'opener') return OF_JOB[c.job];
  return undefined;
};

/** Two or three words on what he brings: first what this draft needs, then what he is known for. */
export function fitTags(hero: Hero, clauses: readonly Clause[]): FitTag[] {
  const fromDraft = clauses.map(OF_CLAUSE);
  const t = traitsOf(hero);
  const known = [...t.jobs].map((j) => OF_JOB[j]);
  const extra: (FitTag | undefined)[] = [t.damage === 'magic' ? 'magic' : 'dps', t.peak === 3 ? 'late' : undefined];
  return [...new Set([...fromDraft, ...known, ...extra].filter((x): x is FitTag => x !== undefined))].slice(0, 3);
}
