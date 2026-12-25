'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { validateShopItem } from './domain/shop';
import { createShopItem, setShopItemActive, updateShopItem } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function go(params: Record<string, string>): never {
  redirect(`/shop?${new URLSearchParams(params).toString()}`);
}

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

export async function createShopItemAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const parsed = parse(fd);
  if (!parsed.ok) go({ error: parsed.error });
  const res = await createShopItem(await database(), parsed.data);
  if (!res.ok) go({ error: res.error });
  revalidatePath('/shop');
  go({ notice: 'created' });
}

export async function updateShopItemAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'not_found' });
  const parsed = parse(fd);
  if (!parsed.ok) go({ error: parsed.error, edit: id });
  const res = await updateShopItem(await database(), id, parsed.data);
  if (!res.ok) go({ error: res.error, edit: id });
  revalidatePath('/shop');
  go({ notice: 'updated' });
}

export async function toggleShopItemAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const nextActive = String(fd.get('next_active') ?? '') === 'true';
  if (!UUID.test(id)) go({ error: 'not_found' });
  const res = await setShopItemActive(await database(), id, nextActive);
  if (!res.ok) go({ error: res.error });
  revalidatePath('/shop');
  go({ notice: nextActive ? 'shown' : 'hidden' });
}
