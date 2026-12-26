/**
 * The player's character as one thing: a skin stands in for the evolution stage, the stage for the warrior
 * in his own gear. What the player owns and wears comes from the server; the chosen stage and the upgrade
 * levels are kept on the phone, because no player can earn them yet.
 */
import type { CosmeticItem, CosmeticType } from '@abouelela/shared';

import type { ItemState, Loadout } from './catalog';
import { PART_SLOTS, STAGE_COUNT, evolutionStage, isPartSlot, mixLevel, mixLoadout, withStageLook, type EvolutionMix } from './evolution';
import { isOrnate } from './frameFit';
import { packArt } from './pack';
import { MAX_UPGRADE } from './upgrade';

export interface SavedLook {
  mix: EvolutionMix | null;
  /** Upgrade level shown on a skin or on the player's own gear. A stage has a level per piece. */
  upgrade: number;
}
export const NO_LOOK: SavedLook = { mix: null, upgrade: 0 };

const whole = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);

/** Reads a saved look; anything this version cannot draw becomes "no stage". */
export function parseLook(raw: unknown): SavedLook {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as { mix?: Partial<EvolutionMix> | null; upgrade?: unknown };
  const upgrade = whole(o.upgrade, 0, MAX_UPGRADE) ?? 0;
  const look = whole(o.mix?.look, 1, STAGE_COUNT);
  if (!o.mix || look === null) return { mix: null, upgrade };
  const parts = {} as EvolutionMix['parts'];
  const levels = {} as EvolutionMix['levels'];
  for (const slot of PART_SLOTS) {
    const stage = whole(o.mix.parts?.[slot], 1, STAGE_COUNT);
    parts[slot] = slot === 'wings' && !evolutionStage(stage)?.hasWings ? null : stage;
    levels[slot] = whole(o.mix.levels?.[slot], 0, MAX_UPGRADE) ?? 0;
  }
  return { mix: { look, parts, levels }, upgrade };
}

/** While a piece of gear is tried on, the skin or stage that would hide it steps aside. */
export const triesGear = (preview: Partial<Record<CosmeticType, string | null>>): boolean => (Object.keys(preview) as CosmeticType[]).some((type) => isGear(type) && Boolean(preview[type]));

export type FigureKind = 'skin' | 'stage' | 'gear';
export interface PlayerLook {
  kind: FigureKind;
  /** The stage to draw; null while a skin or the player's own gear is shown. */
  mix: EvolutionMix | null;
  /** 0 to 10, for the effects round the character. */
  level: number;
  /** On the platform and in the six slots. */
  figure: Loadout;
  /** Round the name and picture: the stage only fills what the player does not wear. */
  card: Loadout;
}

export function playerLook(worn: Loadout, saved: SavedLook): PlayerLook {
  if (worn.skin) return { kind: 'skin', mix: null, level: saved.upgrade, figure: worn, card: worn };
  if (!saved.mix) return { kind: 'gear', mix: null, level: saved.upgrade, figure: worn, card: worn };
  const card = withStageLook(worn, evolutionStage(saved.mix.look));
  const figure = mixLoadout(saved.mix);
  return { kind: 'stage', mix: saved.mix, level: mixLevel(saved.mix), figure: worn.avatar_border ? { ...figure, avatar_border: worn.avatar_border } : figure, card };
}

// ---- the style shop ----
export const SHOP_TABS = ['skin', 'gear', 'avatar_border', 'nameplate', 'badge', 'more'] as const;
export type ShopTab = (typeof SHOP_TABS)[number];
export type GenderFilter = 'all' | 'male' | 'female';

const inPack = (i: CosmeticItem) => packArt(i.previewConfig.art) !== null || isOrnate(i.previewConfig.art) || Boolean(i.previewConfig.layerAssetUrl);
const isMain = (type: CosmeticType) => (SHOP_TABS as readonly string[]).includes(type);
export const isGear = (type: CosmeticType) => type === 'aura' || isPartSlot(type);
/** Not for everybody: the team's own item, or a personal gift until an admin gives it a price. */
export const isHidden = (i: CosmeticItem) => Boolean(i.previewConfig.staffOnly || (i.previewConfig.giftOnly && i.priceCoins === null && i.priceEgp === null && i.priceAds === null));
/** Where the shop sells a type. */
export const shopTabOf = (type: CosmeticType): ShopTab => (isGear(type) ? 'gear' : isMain(type) ? (type as ShopTab) : 'more');
const NONE: ReadonlySet<string> = new Set();
/** The four collections and the gear; everything else that has a price, or is an event prize, is under "more". */
export function shopItems(all: readonly CosmeticItem[], tab: ShopTab, gender: GenderFilter = 'all', owned: ReadonlySet<string> = NONE): CosmeticItem[] {
  // A team item or a personal gift is listed only for who has it.
  const items = all.filter((i) => !isHidden(i) || owned.has(i.id));
  if (tab === 'avatar_border') return items.filter((i) => i.type === tab && i.unlock === null);
  if (tab === 'gear') return items.filter((i) => isGear(i.type) && i.unlock === null);
  if (tab === 'more') return items.filter((i) => !isGear(i.type) && i.type !== 'avatar_border' && !(isMain(i.type) && inPack(i)) && i.unlock === null);
  return items.filter((i) => i.type === tab && inPack(i) && (tab !== 'skin' || gender === 'all' || i.previewConfig.gender === gender));
}

/** The one button of an item: buy, then equip, then equipped. */
export type ShopStep = 'buy' | 'short' | 'equip' | 'equipped' | 'other';
export function shopStep(state: ItemState): ShopStep {
  if (state.kind === 'equipped') return 'equipped';
  if (state.kind === 'owned') return 'equip';
  if (state.kind === 'coins') return state.have >= state.price ? 'buy' : 'short';
  return 'other';
}
