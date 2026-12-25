import 'server-only';

import type { CosmeticPreviewConfig, CosmeticRarity, CosmeticType, CosmeticUnlock } from '@abouelela/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import { mergeLook, type ValidShopItem } from './domain/shop';

export interface ShopItemRow {
  id: string;
  slug: string;
  type: CosmeticType;
  name_ar: string;
  name_en: string;
  rarity: CosmeticRarity;
  price_coins: number | null;
  price_egp: number | null;
  price_ads: number | null;
  unlock: CosmeticUnlock | null;
  preview_config_json: CosmeticPreviewConfig;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export async function loadShopItems(db: SupabaseClient): Promise<Result<ShopItemRow[]>> {
  const { data, error } = await db
    .from('cosmetic_items')
    .select('id,slug,type,name_ar,name_en,rarity,price_coins,price_egp,price_ads,unlock,preview_config_json,is_active,sort_order,created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(1000);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok((data ?? []) as ShopItemRow[]);
}

function row(item: ValidShopItem) {
  return {
    name_ar: item.nameAr,
    name_en: item.nameEn,
    rarity: item.rarity,
    price_coins: item.priceCoins,
    price_egp: item.priceEgp,
    price_ads: item.priceAds,
    unlock: item.unlock,
    preview_config_json: item.preview,
    sort_order: item.sortOrder,
  };
}

/** New items start hidden, so the look can be checked before players see them. */
export async function createShopItem(db: SupabaseClient, item: ValidShopItem): Promise<Result<void>> {
  const { error } = await db.from('cosmetic_items').insert({ ...row(item), slug: item.slug, type: item.type, is_active: false });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

/** The slug and type never change: owners, Google Play products and equipped slots depend on them. */
export async function updateShopItem(db: SupabaseClient, id: string, item: ValidShopItem): Promise<Result<void>> {
  const current = await db.from('cosmetic_items').select('preview_config_json').eq('id', id).maybeSingle();
  if (current.error) return fail(mapDbError(current.error) ?? 'unknown');
  if (!current.data) return fail('not_found');
  const look = mergeLook((current.data.preview_config_json ?? {}) as CosmeticPreviewConfig, item.preview);
  const { data, error } = await db.from('cosmetic_items').update({ ...row(item), preview_config_json: look }).eq('id', id).eq('type', item.type).eq('slug', item.slug).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}

/** Hidden items leave the shop; players who own them keep them. */
export async function setShopItemActive(db: SupabaseClient, id: string, active: boolean): Promise<Result<void>> {
  const { data, error } = await db.from('cosmetic_items').update({ is_active: active }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}
