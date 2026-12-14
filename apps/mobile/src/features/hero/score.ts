import type { Hero } from '@abouelela/shared';

/**
 * Editorial guide score (0–10) shown in the rating ring.
 * Derived only from the editorial 0–100 ratings in the dataset: the mean of a hero's three
 * strongest attributes, so specialists are not punished for what their role never does.
 * It is NOT an official Moonton/in-game statistic and the UI labels it as editorial.
 */
export function heroGuideScore(hero: Pick<Hero, 'ratings'>): number {
  const values = Object.values(hero.ratings).sort((a, b) => b - a).slice(0, 3);
  if (values.length === 0) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return Math.round(mean) / 10;
}
