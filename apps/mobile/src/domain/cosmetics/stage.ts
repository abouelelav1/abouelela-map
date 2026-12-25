/**
 * Where each piece of gear sits on the shadow warrior, and how particles move.
 * Pure, so the layout can be tested without a screen.
 */
import { COSMETIC_RARITIES, GEAR_TYPES, type CosmeticItem, type CosmeticRarity, type CosmeticType, type GearType } from '@abouelela/shared';

import type { Loadout } from './catalog';

/** The figure's own size; everything is scaled from it. */
export const FIGURE = { width: 340, height: 404 } as const;
export interface LayerBox {
  x: number;
  y: number;
  width: number;
}

const BOXES: Record<GearType, LayerBox> = {
  aura: { x: 20, y: 125, width: 300 },
  wings: { x: 44, y: -29, width: 248 },
  armor: { x: 100.5, y: 63, width: 135 },
  helmet: { x: 133, y: 17, width: 79 },
  weapon: { x: -11, y: 72, width: 147 },
};
/** Back to front; the body stands between `behind` and `front`. */
export const LAYER_ORDER = { behind: ['aura', 'wings'], front: ['armor', 'helmet', 'weapon'] } as const satisfies Record<string, readonly GearType[]>;

export interface StageLayer {
  type: GearType;
  item: CosmeticItem;
  box: LayerBox;
  /** The sheet's sword points the other way. */
  flip: boolean;
}

export function stageLayers(loadout: Loadout, place: keyof typeof LAYER_ORDER): StageLayer[] {
  return LAYER_ORDER[place].flatMap((type) => {
    const item = loadout[type];
    if (!item) return [];
    const custom = Boolean(item.previewConfig.layerAssetUrl);
    return [{ type, item, box: (custom && item.previewConfig.layerBox) || BOXES[type], flip: type === 'weapon' && !custom }];
  });
}

// ---- the gear sheet: one row per slot, one column per rarity ----
export const SHEET_ROWS = [...GEAR_TYPES, 'frame'] as const;
export const SHEET_COLUMNS = COSMETIC_RARITIES;

/** The cell of an item's picture: its own `art`, or the usual picture for its slot and rarity. */
export function sheetCell(type: CosmeticType, rarity: CosmeticRarity, art?: string): { row: number; column: number } | null {
  const usual = `${type === 'avatar_border' ? 'frame' : type}-${rarity}`;
  for (const name of [art, usual]) {
    const cut = name?.lastIndexOf('-') ?? -1;
    if (!name || cut < 0) continue;
    const row = (SHEET_ROWS as readonly string[]).indexOf(name.slice(0, cut));
    const column = (SHEET_COLUMNS as readonly string[]).indexOf(name.slice(cut + 1));
    if (row >= 0 && column >= 0) return { row, column };
  }
  return null;
}

// ---- particles ----
export type ParticleKind = 'stars' | 'snow' | 'embers' | 'sparks';
export interface Particle {
  x: number;
  y: number;
  size: number;
  /** Whole turns per loop, so the loop has no jump. */
  turns: number;
  phase: number;
}

/** The same scatter every time: no random numbers while rendering. */
export function makeParticles(count: number): Particle[] {
  const part = (n: number) => n - Math.floor(n);
  return Array.from({ length: count }, (_, i) => ({
    x: part((i + 1) * 0.6180339887),
    y: part((i + 1) * 0.7548776662),
    size: 2 + (i % 4),
    turns: 1 + (i % 2),
    phase: part((i + 1) * 0.5698402910),
  }));
}

/** Place (0–1) and opacity of a particle at `t` (0–1) of the loop. Runs on the UI thread. */
export function particleAt(kind: ParticleKind, p: Particle, t: number): { x: number; y: number; opacity: number } {
  'worklet';
  const wave = Math.sin((t * p.turns * 2 + p.phase) * Math.PI * 2);
  if (kind === 'stars') return { x: p.x, y: p.y, opacity: 0.55 + wave * 0.4 };
  const run = p.y + t * p.turns;
  const along = run - Math.floor(run);
  const fade = Math.sin(along * Math.PI);
  const x = p.x + wave * 0.02;
  if (kind === 'snow') return { x, y: along, opacity: fade * 0.8 };
  return { x, y: 1 - along, opacity: kind === 'sparks' ? fade * (0.7 + wave * 0.3) : fade * 0.85 };
}
