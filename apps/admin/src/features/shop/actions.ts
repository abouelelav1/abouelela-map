'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { validateShopItem } from './domain/shop';
import { createShopItem, setShopItemActive, updateShopItem } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parse(fd: FormData) {
  const text = (key: string) => String(fd.get(key) ?? '');
  const number = (key: string) => (text(key).trim() === '' ? Number.NaN : Number(text(key)));
  return validateShopItem({
    slug: text('slug'),
    type: text('type'),
    nameAr: text('name_ar'),
    nameEn: text('name_en'),
    rarity: text('rarity'),
    priceKind: text('price_kind'),
    price: number('price'),
    unlockKind: text('unlock_kind'),
    adViews: number('ad_views'),
    sortOrder: number('sort_order'),
    stops: fd.getAll('stops').map(String),
    glow: text('glow'),
    textColor: text('text_color'),
    ornament: text('ornament'),
    icon: text('icon'),
    animated: fd.get('animated') === 'on',
    layerUrl: text('layer_url'),
    liveUrl: text('live_url'),
  });
}

async function database() {
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  return db;
}

/** What the drawer and the cards show. The page is not reloaded, so the search, filters and page number stay. */
export type ShopActionState = { ok: true; code: 'created' | 'updated' | 'shown' | 'hidden'; at: number } | { ok: false; code: string; at: number } | null;
const failed = (code: string): ShopActionState => ({ ok: false, code, at: Date.now() });

export async function saveShopItemAction(_previous: ShopActionState, fd: FormData): Promise<ShopActionState> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (id && !UUID.test(id)) return failed('not_found');
  const parsed = parse(fd);
  if (!parsed.ok) return failed(parsed.error);
  const db = await database();
  const res = id ? await updateShopItem(db, id, parsed.data) : await createShopItem(db, parsed.data);
  if (!res.ok) return failed(res.error);
  revalidatePath('/shop');
  return { ok: true, code: id ? 'updated' : 'created', at: Date.now() };
}

export async function toggleShopItemAction(id: string, active: boolean): Promise<ShopActionState> {
  await requireAdmin();
  if (!UUID.test(id)) return failed('not_found');
  const res = await setShopItemActive(await database(), id, active === true);
  if (!res.ok) return failed(res.error);
  revalidatePath('/shop');
  return { ok: true, code: active === true ? 'shown' : 'hidden', at: Date.now() };
}
