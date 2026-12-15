import type { Hero } from '@abouelela/shared';

/** Baseline per editorial tier (null = not yet tiered). */
const TIER_BASE: Record<NonNullable<Hero['tier']> | 'none', number> = { S: 8.5, A: 7.5, B: 6.5, C: 5.5, none: 6 };

/**
 * Editorial guide score (0–10) shown in the rating ring.
 * Derived only from editorial data in the dataset: the editorial tier sets the baseline and the
 * hero's strongest editorial rating (0–100) moves it by up to ±1, so a specialist that excels at
 * its job is not punished for what its role never does.
 * It is NOT an official Moonton/in-game statistic and the UI always labels it as editorial.
 */
export function heroGuideScore(hero: Pick<Hero, 'ratings' | 'tier'>): number {
  const nums = Object.values(hero.ratings).filter((v): v is number => typeof v === 'number');
  const best = nums.length ? Math.max(...nums) : 50;
  const base = TIER_BASE[hero.tier ?? 'none'];
  const score = base + (best - 50) / 50;
  return Math.round(Math.max(0, Math.min(10, score)) * 10) / 10;
}
