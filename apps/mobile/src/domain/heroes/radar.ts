import type { Hero } from '@abouelela/shared';

/** The five axes of the hero radar, in drawing order (clockwise from the top). */
export const RADAR_AXES = ['damage', 'durability', 'mobility', 'control', 'difficulty'] as const;
export type RadarAxis = (typeof RADAR_AXES)[number];

export const RADAR_LABELS: Record<RadarAxis, { ar: string; en: string }> = {
  damage: { ar: 'الضرر', en: 'Damage' },
  durability: { ar: 'البقاء', en: 'Durability' },
  mobility: { ar: 'الحركية', en: 'Mobility' },
  control: { ar: 'التحكم', en: 'CC' },
  difficulty: { ar: 'الصعوبة', en: 'Difficulty' },
};

const DIFFICULTY_SCORE = { easy: 30, medium: 60, hard: 90 } as const;

/** 0–100 per axis from the hero's editorial ratings; null when that rating is not written yet. */
export function heroRadarValues(hero: Pick<Hero, 'ratings' | 'difficulty'>): (number | null)[] {
  return [
    hero.ratings.offense,
    hero.ratings.durability,
    hero.ratings.mobility,
    hero.ratings.control,
    DIFFICULTY_SCORE[hero.difficulty] ?? null,
  ];
}

/** True when every rated axis is known (editorial heroes). */
export const hasFullRadar = (values: readonly (number | null)[]) => values.every((v) => v !== null);

/** Point of axis `i` (of `n`) at `value` 0–100 on a radar of radius `r` centred on (cx, cy). */
export function radarPoint(i: number, n: number, value: number, r: number, cx: number, cy: number): [number, number] {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const k = (Math.max(0, Math.min(100, value)) / 100) * r;
  return [cx + Math.cos(angle) * k, cy + Math.sin(angle) * k];
}

export function radarPolygon(values: readonly number[], r: number, cx: number, cy: number): string {
  return values.map((v, i) => radarPoint(i, values.length, v, r, cx, cy).map((n) => n.toFixed(1)).join(',')).join(' ');
}

/** Tier label for the showcase ("META S"), never invented: null tier → null. */
export function metaLabel(hero: Pick<Hero, 'tier' | 'isMeta'>): string | null {
  if (!hero.tier) return hero.isMeta ? 'META' : null;
  return hero.isMeta ? `META ${hero.tier}` : `TIER ${hero.tier}`;
}

/** Showcase tier: meta S-tier heroes read "S+", otherwise the stored tier. Null when untiered. */
export function displayTier(hero: Pick<Hero, 'tier' | 'isMeta'>): string | null {
  if (!hero.tier) return null;
  return hero.isMeta && hero.tier === 'S' ? 'S+' : hero.tier;
}

/** The giant backdrop word: "META" + tier for meta heroes, "TIER" + tier otherwise. */
export function showcaseWord(hero: Pick<Hero, 'tier' | 'isMeta'>): { lead: string; tier: string } | null {
  const tier = displayTier(hero);
  if (hero.isMeta) return { lead: 'META', tier: tier ?? '' };
  return tier ? { lead: 'TIER', tier } : null;
}

/** Patch-stamped meta mark ("META 2.2.23"); null for heroes that are not meta in their patch. */
export function patchMetaBadge(hero: Pick<Hero, 'isMeta' | 'gameVersionId'>): string | null {
  return hero.isMeta ? `META ${hero.gameVersionId}` : null;
}
