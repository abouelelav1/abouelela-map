import {
  COSMETIC_TYPES,
  EQUIPMENT_SLOTS,
  type CosmeticItem,
  type CosmeticRarity,
  type CosmeticType,
  type EquipmentSlot,
  type Locale,
  type OwnedCosmetic,
  type UnlockKind,
} from '@abouelela/shared';

export const RARITY_ORDER: Record<CosmeticRarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4, sssr: 5 };

/** Display colours per rarity (frames of shop tiles, rarity tags). */
export const RARITY_COLORS: Record<CosmeticRarity, { stops: [string, string]; text: string }> = {
  common: { stops: ['#94A3B8', '#334155'], text: '#CBD5E1' },
  rare: { stops: ['#38BDF8', '#1E3A8A'], text: '#7DD3FC' },
  epic: { stops: ['#A855F7', '#4C1D95'], text: '#D8B4FE' },
  legendary: { stops: ['#F97316', '#7C2D12'], text: '#FDBA74' },
  mythic: { stops: ['#F43F5E', '#7F1D1D'], text: '#FDA4AF' },
  sssr: { stops: ['#FBBF24', '#EA580C'], text: '#FDE68A' },
};

export const cosmeticName = (item: Pick<CosmeticItem, 'nameAr' | 'nameEn'>, locale: Locale) =>
  locale === 'ar' ? item.nameAr : item.nameEn;

/** Shop order: by type, then the catalogue sort order, then rarity. */
export function sortCatalogue(items: readonly CosmeticItem[]): CosmeticItem[] {
  return [...items].sort(
    (a, b) =>
      COSMETIC_TYPES.indexOf(a.type) - COSMETIC_TYPES.indexOf(b.type) ||
      a.sortOrder - b.sortOrder ||
      RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity],
  );
}

export type Loadout = Partial<Record<CosmeticType, CosmeticItem>>;

/** Resolves what a profile shows: equipped items, overridden by any live preview selections. */
export function resolveLoadout(
  catalogue: readonly CosmeticItem[],
  owned: readonly OwnedCosmetic[],
  preview: Partial<Record<CosmeticType, string | null>> = {},
): Loadout {
  const bySlugOrId = new Map<string, CosmeticItem>();
  for (const item of catalogue) {
    bySlugOrId.set(item.id, item);
    bySlugOrId.set(item.slug, item);
  }
  const loadout: Loadout = {};
  for (const entry of owned) {
    if (!entry.isEquipped) continue;
    const item = bySlugOrId.get(entry.cosmeticId);
    if (item) loadout[item.type] = item;
  }
  for (const type of COSMETIC_TYPES) {
    const key = preview[type];
    if (key === undefined) continue;
    if (key === null) delete loadout[type];
    else {
      const item = bySlugOrId.get(key);
      if (item && item.type === type) loadout[type] = item;
    }
  }
  return loadout;
}

export type PurchaseCheck =
  | { ok: true; via: 'coins' | 'google_play' }
  | { ok: false; reason: 'owned' | 'not_for_sale' | 'sign_in_required' | 'insufficient_coins' };

/**
 * Client-side pre-check for the shop button. Each item has one price: earn-only Coins or a
 * Google Play price (none = reward only). The server and Google re-check everything.
 */
export function canBuy(
  item: Pick<CosmeticItem, 'id' | 'slug' | 'priceCoins' | 'priceEgp'>,
  context: { signedIn: boolean; coins: number; owned: readonly OwnedCosmetic[] },
): PurchaseCheck {
  if (context.owned.some((o) => o.cosmeticId === item.id || o.cosmeticId === item.slug)) return { ok: false, reason: 'owned' };
  if (item.priceCoins === null && item.priceEgp === null) return { ok: false, reason: 'not_for_sale' };
  if (!context.signedIn) return { ok: false, reason: 'sign_in_required' };
  if (item.priceCoins !== null) {
    return context.coins >= item.priceCoins ? { ok: true, via: 'coins' } : { ok: false, reason: 'insufficient_coins' };
  }
  return { ok: true, via: 'google_play' };
}

export interface AdOffer {
  watched: number;
  needed: number;
}

/** Progress of the "watch ads" option, or null when it is not offered to this player. */
export function adOffer(
  item: Pick<CosmeticItem, 'id' | 'slug' | 'priceAds'>,
  context: { signedIn: boolean; adsAvailable: boolean; owned: readonly OwnedCosmetic[]; views: Readonly<Record<string, number>> },
): AdOffer | null {
  if (item.priceAds === null || !context.signedIn || !context.adsAvailable) return null;
  if (context.owned.some((o) => o.cosmeticId === item.id || o.cosmeticId === item.slug)) return null;
  return { watched: Math.min(item.priceAds, context.views[item.id] ?? 0), needed: item.priceAds };
}

/** Player level from XP: 500 XP per level, capped at 100, with progress inside the level. */
export function levelFromXp(xp: number): { level: number; progress: number; nextAt: number } {
  const per = 500;
  const level = Math.min(100, Math.floor(Math.max(0, xp) / per) + 1);
  const into = level === 100 ? per : Math.max(0, xp) % per;
  return { level, progress: into / per, nextAt: level === 100 ? xp : level * per };
}

// ---- the shadow warrior ----

export type UnlockProgress = Record<UnlockKind, number>;
export type ItemState =
  | { kind: 'equipped' }
  | { kind: 'owned' }
  /** Reached: the player can take it now. */
  | { kind: 'ready' }
  | { kind: 'locked'; have: number; need: number; by: UnlockKind }
  | { kind: 'coins'; price: number; have: number }
  /** Google Play price or event prize: handled in the shop. */
  | { kind: 'shop' };

const holds = (o: OwnedCosmetic, item: Pick<CosmeticItem, 'id' | 'slug'>) => o.cosmeticId === item.id || o.cosmeticId === item.slug;

/** The owned list after putting an item on or taking it off: one item per type. */
export const wear = (owned: readonly OwnedCosmetic[], item: Pick<CosmeticItem, 'id' | 'slug' | 'type'>, on: boolean): OwnedCosmetic[] =>
  owned.map((o) => (o.type === item.type ? { ...o, isEquipped: on && holds(o, item) } : o));

export function itemState(item: CosmeticItem, context: { owned: readonly OwnedCosmetic[]; progress: UnlockProgress | null; coins: number }): ItemState {
  const mine = context.owned.find((o) => holds(o, item));
  if (mine) return { kind: mine.isEquipped ? 'equipped' : 'owned' };
  if (item.unlock) {
    const have = context.progress?.[item.unlock.kind] ?? 0;
    return have >= item.unlock.value ? { kind: 'ready' } : { kind: 'locked', have, need: item.unlock.value, by: item.unlock.kind };
  }
  return item.priceCoins !== null ? { kind: 'coins', price: item.priceCoins, have: context.coins } : { kind: 'shop' };
}

const share = (s: ItemState) => (s.kind === 'ready' ? 1 : s.kind === 'locked' ? s.have / s.need : s.kind === 'coins' ? Math.min(0.99, s.have / s.price) : -1);
/** The reward to show first: one that can be taken, or else the closest. Coins are a choice, not a goal, so they never show here. */
export function nextReward(items: readonly CosmeticItem[], stateOf: (i: CosmeticItem) => ItemState): { item: CosmeticItem; state: ItemState } | null {
  return items
    .map((item) => ({ item, state: stateOf(item) }))
    .filter((x) => x.state.kind === 'ready' || x.state.kind === 'locked')
    .sort((a, b) => share(b.state) - share(a.state) || RARITY_ORDER[a.item.rarity] - RARITY_ORDER[b.item.rarity])[0] ?? null;
}

/** The short list on the profile: take now, then worn, then what is closest. */
export function highlights(items: readonly CosmeticItem[], stateOf: (i: CosmeticItem) => ItemState, limit: number): CosmeticItem[] {
  const rank: Record<ItemState['kind'], number> = { ready: 0, owned: 1, equipped: 2, locked: 3, coins: 3, shop: 4 };
  return items
    .map((item) => ({ item, state: stateOf(item) }))
    .sort((a, b) => rank[a.state.kind] - rank[b.state.kind] || share(b.state) - share(a.state) || RARITY_ORDER[b.item.rarity] - RARITY_ORDER[a.item.rarity])
    .slice(0, limit)
    .map((x) => x.item);
}

/** Only the shop has it: a price, and not owned. */
export const isForSale = (s: ItemState) => s.kind === 'coins' || s.kind === 'shop';
const ROW_ORDER: Record<ItemState['kind'], number> = { equipped: 0, owned: 1, ready: 2, locked: 3, coins: 4, shop: 4 };
/** The profile's row for one type: worn, owned, ready to take, then what playing opens, closest first. Nothing that is sold, and a team item only for who has it. */
export function profileItems(items: readonly CosmeticItem[], stateOf: (i: CosmeticItem) => ItemState, type?: CosmeticType): CosmeticItem[] {
  return items
    .filter((i) => type === undefined || i.type === type)
    .map((item) => ({ item, state: stateOf(item) }))
    .filter((x) => !isForSale(x.state) && (!(x.item.previewConfig.staffOnly || x.item.previewConfig.giftOnly) || x.state.kind === 'owned' || x.state.kind === 'equipped'))
    .sort((a, b) => ROW_ORDER[a.state.kind] - ROW_ORDER[b.state.kind] || share(b.state) - share(a.state) || RARITY_ORDER[b.item.rarity] - RARITY_ORDER[a.item.rarity])
    .map((x) => x.item);
}

const RARITY_POWER: Record<CosmeticRarity, number> = { common: 100, rare: 250, epic: 500, legendary: 900, mythic: 1500, sssr: 2500 };
/** The warrior's strength in this app: what he wears and the player's level. It is not an MLBB number. */
export const warriorPower = (loadout: Loadout, level: number): number =>
  level * 50 + EQUIPMENT_SLOTS.reduce((n, slot) => n + (loadout[slot] ? RARITY_POWER[loadout[slot].rarity] : 0), 0);
/** The rank beside the name: the average of the six slots, so one strong item is not enough. */
export function warriorTier(loadout: Loadout): CosmeticRarity {
  const worn = EQUIPMENT_SLOTS.map((slot) => loadout[slot]).filter((i): i is CosmeticItem => Boolean(i));
  const average = Math.floor(worn.reduce((n, i) => n + RARITY_ORDER[i.rarity], 0) / EQUIPMENT_SLOTS.length);
  return (Object.keys(RARITY_ORDER) as CosmeticRarity[]).find((r) => RARITY_ORDER[r] === average) ?? 'common';
}
export const isEquipmentSlot = (t: CosmeticType): t is EquipmentSlot => (EQUIPMENT_SLOTS as readonly string[]).includes(t);
