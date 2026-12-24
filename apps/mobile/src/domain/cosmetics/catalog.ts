import {
  COSMETIC_TYPES,
  type CosmeticItem,
  type CosmeticRarity,
  type CosmeticType,
  type Locale,
  type OwnedCosmetic,
} from '@abouelela/shared';

export const RARITY_ORDER: Record<CosmeticRarity, number> = { rare: 0, epic: 1, legendary: 2, mythic: 3 };

/** Display colours per rarity (frames of shop tiles, rarity tags). */
export const RARITY_COLORS: Record<CosmeticRarity, { stops: [string, string]; text: string }> = {
  rare: { stops: ['#38BDF8', '#1E3A8A'], text: '#7DD3FC' },
  epic: { stops: ['#A855F7', '#4C1D95'], text: '#D8B4FE' },
  legendary: { stops: ['#F97316', '#7C2D12'], text: '#FDBA74' },
  mythic: { stops: ['#FBBF24', '#92400E'], text: '#FDE68A' },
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
