import type { HeroMastery, HeroMasteryFile } from '@abouelela/shared';
import raw from '@abouelela/shared/seed/hero-mastery.json';

/** Bundled plans, so they work offline. CI checks the file (`npm run validate-seed`), so it is not parsed again here. */
const plans = new Map((raw as unknown as HeroMasteryFile).plans.map((p) => [p.heroId, p]));

export const getMasteryPlan = (heroId: string): HeroMastery | null => plans.get(heroId) ?? null;
export const masteryHeroIds: readonly string[] = [...plans.keys()];
