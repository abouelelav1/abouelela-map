/** Search, filters, order and pictures of the shop list. The whole catalogue is one light query, so all of it runs in the browser. */
import type { CosmeticRarity, CosmeticType } from '@abouelela/shared';

import type { ShopItemRow } from '../repository';
import art from './art.json';
import { priceKindOf, type PriceKind } from './shop';

export const TABS = ['all', 'skin', 'avatar_border', 'nameplate', 'badge'] as const;
export const SORTS = ['newest', 'price_down', 'price_up', 'name'] as const;
export const PAGE_SIZES = [12, 24, 48] as const;
export type Tab = (typeof TABS)[number];
export type Sort = (typeof SORTS)[number];

export interface ShopFilters {
  q: string;
  /** One type, or all. The tabs are the usual ones; the filter box has the rest. */
  type: 'all' | CosmeticType;
  rarity: 'all' | CosmeticRarity;
  price: 'all' | PriceKind;
  status: 'all' | 'live' | 'hidden';
  sort: Sort;
}
export const NO_FILTERS: ShopFilters = { q: '', type: 'all', rarity: 'all', price: 'all', status: 'all', sort: 'newest' };

/** Arabic letters that people type in different ways count as one. */
export const plain = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();

const amount = (i: ShopItemRow): number => Number(i.price_coins ?? i.price_egp ?? 0);
/** Coins and pounds are not compared with each other: Coins first, then Google Play, then what has no price. */
const kindOrder = (i: ShopItemRow): number => (i.price_coins !== null ? 0 : i.price_egp !== null ? 1 : 2);

export function listShop(items: readonly ShopItemRow[], f: ShopFilters, isAr: boolean): ShopItemRow[] {
  const words = plain(f.q).split(/\s+/).filter(Boolean);
  const found = items.filter((i) => {
    if (f.type !== 'all' && i.type !== f.type) return false;
    if (f.rarity !== 'all' && i.rarity !== f.rarity) return false;
    if (f.price !== 'all' && priceKindOf(i) !== f.price) return false;
    if (f.status !== 'all' && i.is_active !== (f.status === 'live')) return false;
    const text = plain(`${i.name_ar} ${i.name_en} ${i.slug}`);
    return words.every((w) => text.includes(w));
  });
  const name = (i: ShopItemRow) => (isAr ? i.name_ar : i.name_en);
  const byName = (a: ShopItemRow, b: ShopItemRow) => name(a).localeCompare(name(b), isAr ? 'ar' : 'en');
  switch (f.sort) {
    case 'name':
      return found.sort(byName);
    case 'price_down':
      return found.sort((a, b) => kindOrder(a) - kindOrder(b) || amount(b) - amount(a) || byName(a, b));
    case 'price_up':
      return found.sort((a, b) => kindOrder(a) - kindOrder(b) || amount(a) - amount(b) || byName(a, b));
    default:
      return found.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.sort_order - b.sort_order || a.slug.localeCompare(b.slug));
  }
}

export const activeFilters = (f: ShopFilters): number => [f.rarity !== 'all', f.price !== 'all', f.status !== 'all', f.type !== 'all' && !(TABS as readonly string[]).includes(f.type)].filter(Boolean).length;

const ART = new Set<string>(art);
export type PicturedItem = Pick<ShopItemRow, 'slug' | 'type' | 'rarity' | 'preview_config_json'>;
/** The item's own picture: an uploaded one, else the app's artwork; null when the app draws it from colours. */
export function pictureOf(item: PicturedItem): string | null {
  const { layerAssetUrl, art: name } = item.preview_config_json;
  if (layerAssetUrl) return layerAssetUrl;
  const usual = `${item.type === 'avatar_border' ? 'frame' : item.type}-${item.rarity}`;
  const key = [item.slug, name, usual].find((k) => k && ART.has(k));
  return key ? `/shop-art/${key}.webp` : null;
}

export function shopStats(items: readonly ShopItemRow[]) {
  return {
    total: items.length,
    live: items.filter((i) => i.is_active).length,
    coins: items.filter((i) => i.price_coins !== null).length,
    play: items.filter((i) => i.price_egp !== null).length,
  };
}
