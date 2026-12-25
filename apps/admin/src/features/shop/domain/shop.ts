/** Shop catalogue (cosmetic_items). Pure validation shared by the admin actions and tests. */
import { COSMETIC_RARITIES, COSMETIC_TYPES, UNLOCK_KINDS, type CosmeticPreviewConfig, type CosmeticRarity, type CosmeticType, type CosmeticUnlock } from '@abouelela/shared';

/** One way to get an item (owner rule): earned Coins, Google Play in EGP, progress in the app, or reward only. */
export const PRICE_KINDS = ['coins', 'egp', 'progress', 'reward'] as const;
export const UNLOCK_MAX = 99_999;
/** Settings this form edits; the rest of an item's look (picture, movement, particles) is kept as it is. */
export const FORM_LOOK_KEYS = ['stops', 'glow', 'textColor', 'icon', 'ornament', 'animated', 'layerAssetUrl', 'liveVideoUrl'] as const;
export type PriceKind = (typeof PRICE_KINDS)[number];

export const ORNAMENTS = ['none', 'crown', 'circuit', 'flame', 'void', 'laurel'] as const;
export const COINS_MAX = 1_000_000;
export const EGP_MAX = 10_000;
export const ADS_MAX = 50;

export interface ShopItemInput {
  slug: string;
  type: string;
  nameAr: string;
  nameEn: string;
  rarity: string;
  priceKind: string;
  /** Coins, EGP, or the number to reach when `priceKind` is `progress`. */
  price: number;
  unlockKind: string;
  /** Rewarded ads that also unlock the item; 0 = not offered. */
  adViews: number;
  sortOrder: number;
  /** Up to four colours; empty entries are ignored. */
  stops: string[];
  glow: string;
  textColor: string;
  ornament: string;
  icon: string;
  animated: boolean;
  /** https picture (animated WebP too) drawn on the character instead of the usual one. */
  layerUrl: string;
  /** https loop of a skin (animated WebP). */
  liveUrl: string;
}

export interface ValidShopItem {
  slug: string;
  type: CosmeticType;
  nameAr: string;
  nameEn: string;
  rarity: CosmeticRarity;
  priceCoins: number | null;
  priceEgp: number | null;
  priceAds: number | null;
  unlock: CosmeticUnlock | null;
  sortOrder: number;
  preview: CosmeticPreviewConfig;
}

export type ShopItemError = 'bad_slug' | 'bad_name' | 'bad_type' | 'bad_rarity' | 'bad_price' | 'bad_ads' | 'bad_color' | 'bad_stops' | 'bad_icon' | 'bad_sort_order' | 'bad_unlock' | 'bad_layer' | 'bad_live';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const has = (list: readonly string[], v: string) => list.includes(v);

export function validateShopItem(input: ShopItemInput): { ok: true; data: ValidShopItem } | { ok: false; error: ShopItemError } {
  const bad = (error: ShopItemError) => ({ ok: false as const, error });
  const slug = input.slug.trim().toLowerCase();
  if (!SLUG.test(slug) || slug.length < 3 || slug.length > 64) return bad('bad_slug');
  const nameAr = input.nameAr.trim();
  const nameEn = input.nameEn.trim();
  if ([nameAr, nameEn].some((n) => n.length < 2 || n.length > 48)) return bad('bad_name');
  if (!has(COSMETIC_TYPES, input.type)) return bad('bad_type');
  if (!has(COSMETIC_RARITIES, input.rarity)) return bad('bad_rarity');
  if (!has(PRICE_KINDS, input.priceKind)) return bad('bad_price');
  if (input.priceKind === 'coins' && !(Number.isInteger(input.price) && input.price > 0 && input.price <= COINS_MAX)) return bad('bad_price');
  if (input.priceKind === 'egp' && !(input.price > 0 && input.price <= EGP_MAX && Math.round(input.price * 100) === input.price * 100)) return bad('bad_price');
  if (input.priceKind === 'progress' && !(has(UNLOCK_KINDS, input.unlockKind) && Number.isInteger(input.price) && input.price > 0 && input.price <= UNLOCK_MAX)) return bad('bad_unlock');
  if (!Number.isInteger(input.adViews) || input.adViews < 0 || input.adViews > ADS_MAX) return bad('bad_ads');
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > 10000) return bad('bad_sort_order');

  const stops = input.stops.map((c) => c.trim()).filter(Boolean);
  const glow = input.glow.trim();
  const textColor = input.textColor.trim();
  if ([...stops, glow, textColor].some((c) => c !== '' && !HEX.test(c))) return bad('bad_color');
  // Titles are coloured text; everything else is drawn from a gradient.
  if (input.type === 'title' ? textColor === '' : stops.length < 2 || stops.length > 4) return bad('bad_stops');
  const icon = input.icon.trim();
  if (icon && !/^[a-z0-9-]{2,32}$/.test(icon)) return bad('bad_icon');

  const layerUrl = input.layerUrl.trim();
  if (layerUrl && !/^https:\/\/[^\s"'<>]+$/.test(layerUrl)) return bad('bad_layer');

  const liveUrl = input.liveUrl.trim();
  if (liveUrl && (input.type !== 'skin' || !/^https:\/\/[^\s"'<>]+\.(?:webp|gif|avif|mp4|webm)(?:\?[^\s"'<>]*)?$/i.test(liveUrl))) return bad('bad_live');

  const preview: CosmeticPreviewConfig = {};
  if (stops.length) preview.stops = stops;
  if (glow) preview.glow = glow;
  if (textColor) preview.textColor = textColor;
  if (icon) preview.icon = icon;
  if (has(ORNAMENTS, input.ornament) && input.ornament !== 'none') preview.ornament = input.ornament as CosmeticPreviewConfig['ornament'];
  if (input.animated) preview.animated = true;
  if (layerUrl) preview.layerAssetUrl = layerUrl;
  if (liveUrl) preview.liveVideoUrl = liveUrl;

  return {
    ok: true,
    data: {
      slug,
      type: input.type as CosmeticType,
      nameAr,
      nameEn,
      rarity: input.rarity as CosmeticRarity,
      priceCoins: input.priceKind === 'coins' ? input.price : null,
      priceEgp: input.priceKind === 'egp' ? input.price : null,
      priceAds: input.adViews || null,
      unlock: input.priceKind === 'progress' ? { kind: input.unlockKind as CosmeticUnlock['kind'], value: input.price } : null,
      sortOrder: input.sortOrder,
      preview,
    },
  };
}

/** The look to store: what the form says, over the parts it does not show. */
export function mergeLook(current: CosmeticPreviewConfig, edited: CosmeticPreviewConfig): CosmeticPreviewConfig {
  const kept = Object.fromEntries(Object.entries(current).filter(([key]) => !(FORM_LOOK_KEYS as readonly string[]).includes(key)));
  return { ...kept, ...edited };
}

export function priceKindOf(row: { price_coins: number | null; price_egp: number | string | null; unlock?: CosmeticUnlock | null }): PriceKind {
  if (row.unlock) return 'progress';
  return row.price_coins !== null ? 'coins' : row.price_egp !== null ? 'egp' : 'reward';
}
