/**
 * The ten evolution stages of the shadow warrior, from the owner's pack.
 *
 * A stage (1–10) describes the whole character; a rarity describes one item. Two neighbouring stages may
 * share a rarity, so the database needs no rarity beyond the six it has. Nothing here is saved or earned yet.
 */
import type { CosmeticItem, CosmeticPreviewConfig, CosmeticRarity, CosmeticType } from '@abouelela/shared';

import manifest from '../../../assets/profile_evolution/manifest.json';

import type { Loadout } from './catalog';
import type { ParticleKind } from './stage';

export const STAGE_COUNT = 10;
export const STAGE_RARITY: readonly CosmeticRarity[] = ['common', 'common', 'rare', 'rare', 'epic', 'epic', 'legendary', 'mythic', 'mythic', 'sssr'];
/** The pack names the stages in Arabic only. */
const NAMES_EN = ['Shadow Novice', 'Shadow Fighter', 'Blade Guard', 'Storm Knight', 'Galaxy Phantom', 'Worldslayer', 'Hero of Legends', 'Lord of Dimensions', 'Eclipse Emperor', 'Supreme Ruler'] as const;

/** How each `vfx.aura` of the pack is drawn: which lights rise, and how many lines of lightning flash. */
const AURAS: Record<string, { particles: ParticleKind; bolts: number }> = {
  none: { particles: 'embers', bolts: 0 },
  soft_mist: { particles: 'embers', bolts: 0 },
  blue_mist: { particles: 'embers', bolts: 0 },
  electric_sparks: { particles: 'sparks', bolts: 3 },
  shadow_mist_wings: { particles: 'embers', bolts: 0 },
  plasma_lightning: { particles: 'sparks', bolts: 4 },
  solar_embers: { particles: 'embers', bolts: 0 },
  crimson_vortex: { particles: 'embers', bolts: 0 },
  eclipse_orbit: { particles: 'stars', bolts: 0 },
  sssr_galaxy_burst: { particles: 'stars', bolts: 2 },
};
/** The pack asks for up to 60 lights; each is a moving view, so weaker phones get fewer. */
export const MAX_STAGE_PARTICLES = 26;

export interface EvolutionStage {
  stage: number;
  code: string;
  nameAr: string;
  nameEn: string;
  rarity: CosmeticRarity;
  hasWings: boolean;
  colors: { primary: string; secondary: string; glow: string; bg: string };
  /** Colour of the name and the stage's title. */
  text: string;
  magicCircle: boolean;
  /** False only for the first stage: its border and name stand still. */
  living: boolean;
  particles: { kind: ParticleKind; count: number };
  bolts: number;
}

export const EVOLUTION_STAGES: readonly EvolutionStage[] = manifest.tiers.map((tier, i) => {
  const aura = AURAS[tier.vfx.aura] ?? AURAS.none!;
  return {
    stage: tier.tier,
    code: tier.code,
    nameAr: tier.name_ar,
    nameEn: NAMES_EN[i]!,
    rarity: STAGE_RARITY[i]!,
    hasWings: tier.has_wings,
    colors: tier.colors,
    // The last stage glows purple, but it is a golden one.
    text: tier.tier === STAGE_COUNT ? tier.colors.primary : tier.colors.glow,
    magicCircle: tier.vfx.magic_circle,
    living: tier.vfx.border_anim !== 'static',
    particles: { kind: aura.particles, count: Math.min(MAX_STAGE_PARTICLES, tier.vfx.particles) },
    bolts: aura.bolts,
  };
});

export const evolutionStage = (n: number | null): EvolutionStage | null => (n === null ? null : (EVOLUTION_STAGES[n - 1] ?? null));

/** The stage as things to wear, so the slots, the cover, the frame and the name need no code of their own. */
export function stageLoadout(s: EvolutionStage): Loadout {
  const { primary, secondary, glow, bg } = s.colors;
  // The gear sheet has one frame and one aura per rarity; the white stage takes the silver ones, not mythic red.
  const tone = s.stage === 9 ? 'common' : s.rarity;
  const item = (type: CosmeticType, previewConfig: CosmeticPreviewConfig): CosmeticItem => ({
    id: `evolution-${s.stage}-${type}`,
    slug: `evolution-${s.stage}-${type}`,
    type,
    nameAr: s.nameAr,
    nameEn: s.nameEn,
    rarity: s.rarity,
    priceCoins: null,
    priceEgp: null,
    priceAds: null,
    unlock: null,
    previewConfig: { stops: [glow, primary], glow, ...previewConfig },
    sortOrder: 0,
  });
  return {
    helmet: item('helmet', {}),
    armor: item('armor', {}),
    weapon: item('weapon', {}),
    ...(s.hasWings ? { wings: item('wings', {}) } : null),
    ...(s.particles.count > 0 ? { aura: item('aura', { art: `aura-${tone}` }) } : null),
    avatar_border: item('avatar_border', { art: `frame-${tone}`, shape: 'square', animated: s.living }),
    name_style: item('name_style', { stops: [s.text, s.stage === STAGE_COUNT ? '#FFF3B0' : primary], textColor: s.text, animated: s.living }),
    banner: item('banner', { stops: [secondary, bg, '#09090F'], particles: s.particles.kind, animated: s.living }),
  };
}

/** The profile's cover, frame and name in the stage's colours; the player's title, badge and theme stay. */
export function withStageLook(loadout: Loadout, s: EvolutionStage | null): Loadout {
  if (!s) return loadout;
  const { avatar_border, name_style, banner } = stageLoadout(s);
  return { ...loadout, avatar_border, name_style, banner };
}

/** Time of one sweep of light at an upgrade level, from the pack. */
export function shimmerMs(level: number): number {
  const speeds = manifest.upgrade_vfx_levels;
  return (level >= 10 ? speeds['10'] : level >= 7 ? speeds['7-9'] : level >= 4 ? speeds['4-6'] : speeds['1-3']).shimmerSpeedMs;
}

// ---- the sheets written by scripts/make-evolution-sheets.py ----
export const PART_SLOTS = ['helmet', 'armor', 'weapon', 'wings'] as const;
export type PartSlot = (typeof PART_SLOTS)[number];
export type EvolutionPicture = 'character' | 'card' | PartSlot;
export const SHEETS = {
  characters: { columns: 5, rows: 2, ratio: 372 / 280 },
  cards: { columns: 5, rows: 2, ratio: 280 / 168 },
  parts: { columns: 4, rows: 10, ratio: 1 },
} as const;
export interface SheetPlace {
  sheet: keyof typeof SHEETS;
  column: number;
  row: number;
}

/** Where a stage's picture is, or null for the wings of the first four stages. */
export function evolutionPlace(stage: number, picture: EvolutionPicture): SheetPlace | null {
  const s = evolutionStage(stage);
  if (!s || (picture === 'wings' && !s.hasWings)) return null;
  const n = stage - 1;
  if (picture === 'character' || picture === 'card') return { sheet: `${picture}s`, column: n % 5, row: Math.floor(n / 5) };
  return { sheet: 'parts', column: PART_SLOTS.indexOf(picture), row: n };
}
