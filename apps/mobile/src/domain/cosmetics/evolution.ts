/**
 * The ten evolution stages of the shadow warrior, from the owner's pack.
 *
 * A stage (1–10) describes the whole character; a rarity describes one item. Two neighbouring stages may
 * share a rarity, so the database needs no rarity beyond the six it has. Nothing here is saved or earned yet.
 */
import { EVOLUTION_TIERS, EVOLUTION_TIER_RARITY, type CosmeticItem, type CosmeticPreviewConfig, type CosmeticRarity, type CosmeticType, type EvolutionTier } from '@abouelela/shared';

import layerIndex from '../../../assets/profile_evolution/layers.json';
import manifest from '../../../assets/profile_evolution/manifest.json';

import type { Loadout } from './catalog';
import type { ParticleKind } from './stage';

export const STAGE_COUNT = EVOLUTION_TIERS.length;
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
  tier: EvolutionTier;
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
    tier: EVOLUTION_TIERS[i]!,
    code: tier.code,
    nameAr: tier.name_ar,
    nameEn: NAMES_EN[i]!,
    rarity: EVOLUTION_TIER_RARITY[EVOLUTION_TIERS[i]!],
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

/** The stage's cover, frame and name where the player wears none of his own. */
export function withStageLook(loadout: Loadout, s: EvolutionStage | null): Loadout {
  if (!s) return loadout;
  const { avatar_border, name_style, banner } = stageLoadout(s);
  return { avatar_border, name_style, banner, ...loadout };
}

/** Time of one sweep of light at an upgrade level, from the pack. */
export function shimmerMs(level: number): number {
  const speeds = manifest.upgrade_vfx_levels;
  return (level >= 10 ? speeds['10'] : level >= 7 ? speeds['7-9'] : level >= 4 ? speeds['4-6'] : speeds['1-3']).shimmerSpeedMs;
}

// ---- free mix: any stage's piece on the same body ----
export const PART_SLOTS = ['helmet', 'armor', 'weapon', 'wings'] as const;
export type PartSlot = (typeof PART_SLOTS)[number];
export const isPartSlot = (type: string): type is PartSlot => (PART_SLOTS as readonly string[]).includes(type);
export type MixTarget = PartSlot | 'all';

export interface EvolutionMix {
  /** Gives the circle, the lights, the cover, the frame and the name. */
  look: number;
  /** The stage each piece comes from; null = not worn. */
  parts: Record<PartSlot, number | null>;
  /** 0 = no upgrade, 10 = MAX. */
  levels: Record<PartSlot, number>;
}

const NO_LEVELS: EvolutionMix['levels'] = { helmet: 0, armor: 0, weapon: 0, wings: 0 };

/** A whole stage. Its upgrade levels carry over from the mix before it. */
export function fullStage(stage: number, before: EvolutionMix | null = null): EvolutionMix {
  return {
    look: stage,
    parts: { helmet: stage, armor: stage, weapon: stage, wings: evolutionStage(stage)?.hasWings ? stage : null },
    levels: before?.levels ?? NO_LEVELS,
  };
}

/** Puts a stage's piece on, or takes the piece off with null. */
export function withPart(mix: EvolutionMix, slot: PartSlot, stage: number | null): EvolutionMix {
  const worn = slot === 'wings' && !evolutionStage(stage)?.hasWings ? null : stage;
  return { ...mix, parts: { ...mix.parts, [slot]: worn } };
}

export function withLevel(mix: EvolutionMix, target: MixTarget, level: number): EvolutionMix {
  const levels = target === 'all' ? { helmet: level, armor: level, weapon: level, wings: level } : { ...mix.levels, [target]: level };
  return { ...mix, levels };
}

/** The level of one piece, or of the character: his weakest worn piece, so MAX means every piece is MAX. */
export function mixLevel(mix: EvolutionMix, target: MixTarget = 'all'): number {
  if (target !== 'all') return mix.parts[target] === null ? 0 : mix.levels[target];
  const worn = PART_SLOTS.filter((slot) => mix.parts[slot] !== null);
  return worn.length === 0 ? 0 : Math.min(...worn.map((slot) => mix.levels[slot]));
}

/** The mix as things to wear: each piece from its own stage, the rest from the look. */
export function mixLoadout(mix: EvolutionMix): Loadout {
  const look = evolutionStage(mix.look);
  const worn: Loadout = look ? { ...stageLoadout(look) } : {};
  for (const slot of PART_SLOTS) {
    delete worn[slot];
    const s = evolutionStage(mix.parts[slot]);
    const item = s ? stageLoadout(s)[slot] : undefined;
    if (item) worn[slot] = item;
  }
  return worn;
}

// ---- the sheets written by scripts/make-evolution-sheets.py ----
export const CARD_SHEET = { columns: 5, rows: 2, ratio: 280 / 168 } as const;
/** The canvas every layer shares. */
export const LAYER_CANVAS = { width: layerIndex.canvas[0]!, height: layerIndex.canvas[1]! } as const;
export const LAYER_SHEETS: readonly { width: number; height: number }[] = layerIndex.sheets.map(([width, height]) => ({ width: width!, height: height! }));

export interface LayerCell {
  sheet: number;
  /** Place on the sheet. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Place on the canvas. */
  left: number;
  top: number;
}
export type LayerName = PartSlot | 'weapon_back' | 'base';
const CELLS = layerIndex.layers as Readonly<Record<string, LayerCell>>;
export const layerCell = (stage: number, layer: LayerName): LayerCell | null => CELLS[`${stage}/${layer}`] ?? null;

export interface FigureLayer {
  key: string;
  name: LayerName;
  cell: LayerCell;
}

/** What to draw, back to front. The bare body shows only where nothing covers it. */
export function figureLayers(parts: EvolutionMix['parts']): FigureLayer[] {
  const wanted: [LayerName, number | null][] = [
    ['wings', parts.wings],
    // A spear or a scythe goes behind the shoulder and comes out by the hand.
    ['weapon_back', parts.weapon],
    ['base', parts.armor === null || parts.helmet === null ? 0 : null],
    ['armor', parts.armor],
    ['helmet', parts.helmet],
    ['weapon', parts.weapon],
  ];
  return wanted.flatMap(([name, stage]) => {
    const cell = stage === null ? null : layerCell(stage, name);
    return cell ? [{ key: `${stage}/${name}`, name, cell }] : [];
  });
}

/** How far the pieces reach from the middle of the canvas, so wide wings and swords can be kept inside the character's box. */
export const layersReach = (layers: readonly FigureLayer[]): number =>
  layers.reduce((far, { cell }) => Math.max(far, LAYER_CANVAS.width / 2 - cell.left, cell.left + cell.width - LAYER_CANVAS.width / 2), 0);

export interface LayerWindow {
  left: number;
  top: number;
  size: number;
}

/** The square of the canvas that shows one piece as an icon. */
export function partWindow(stage: number, slot: PartSlot): LayerWindow | null {
  const cells = [layerCell(stage, slot), slot === 'weapon' ? layerCell(stage, 'weapon_back') : null].filter((c): c is LayerCell => c !== null);
  if (cells.length === 0) return null;
  // The suit runs down to the boots; its icon is the chest.
  if (slot === 'armor') return { left: 295, top: 175, size: 260 };
  const left = Math.min(...cells.map((c) => c.left));
  const top = Math.min(...cells.map((c) => c.top));
  const width = Math.max(...cells.map((c) => c.left + c.width)) - left;
  const height = Math.max(...cells.map((c) => c.top + c.height)) - top;
  const size = Math.max(width, height) * 1.06;
  return { left: left - (size - width) / 2, top: top - (size - height) / 2, size };
}
