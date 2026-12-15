import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { GameVersionOption } from '@/features/heroes/repository';
import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import type { ItemListItem, ItemRow, ItemWrite } from './domain/itemForm';

/**
 * Items data access for the admin console. Runs under the signed-in admin's session
 * so RLS (`is_admin()`) authorises writes and audit triggers record the actor.
 */

const LIST_COLUMNS = 'id,name,category,tier,price,stats,is_published,game_version_id,updated_at';

interface ItemListDbRow {
  id: string;
  name: Localized;
  category: ItemListItem['category'];
  tier: number;
  price: number;
  stats: ItemListItem['stats'];
  is_published: boolean;
  game_version_id: string;
  updated_at: string;
}

export async function listItems(db: SupabaseClient): Promise<Result<ItemListItem[]>> {
  const { data, error } = await db.from('items').select(LIST_COLUMNS).order('category').order('price', { ascending: false }).limit(1000);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok(
    (data as unknown as ItemListDbRow[]).map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      tier: r.tier,
      price: r.price,
      stats: Array.isArray(r.stats) ? r.stats : [],
      isPublished: r.is_published,
      gameVersionId: r.game_version_id,
      updatedAt: r.updated_at,
    })),
  );
}

export async function getItem(db: SupabaseClient, id: string): Promise<Result<ItemRow>> {
  const { data, error } = await db.from('items').select('*').eq('id', id).maybeSingle();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data ? ok(data as ItemRow) : fail('not_found');
}

export async function createItem(db: SupabaseClient, write: ItemWrite): Promise<Result<{ id: string; updatedAt: string }>> {
  const { data, error } = await db.from('items').insert(write).select('id,updated_at').single();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({ id: data.id as string, updatedAt: data.updated_at as string });
}

export async function updateItem(
  db: SupabaseClient,
  id: string,
  expectedUpdatedAt: string,
  write: ItemWrite,
): Promise<Result<{ updatedAt: string }>> {
  const { id: _id, ...patch } = write;
  const { data, error } = await db
    .from('items')
    .update(patch)
    .eq('id', id)
    .eq('updated_at', expectedUpdatedAt)
    .select('updated_at');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const updated = data?.[0];
  if (data && data.length === 1 && updated) return ok({ updatedAt: updated.updated_at as string });

  const { data: current, error: readError } = await db.from('items').select('id').eq('id', id).maybeSingle();
  if (readError) return fail(mapDbError(readError) ?? 'unknown');
  return fail(current ? 'conflict' : 'not_found');
}

export async function setItemPublished(db: SupabaseClient, id: string, published: boolean): Promise<Result<null>> {
  const { data, error } = await db.from('items').update({ is_published: published }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data && data.length === 1 ? ok(null) : fail('not_found');
}

export async function deleteItem(db: SupabaseClient, id: string): Promise<Result<null>> {
  const { data, error } = await db.from('items').delete().eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data && data.length === 1 ? ok(null) : fail('not_found');
}

export async function listItemGameVersions(db: SupabaseClient): Promise<Result<GameVersionOption[]>> {
  const { data, error } = await db.from('game_versions').select('id,name,is_current').order('released_at', { ascending: false });
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok(
    ((data ?? []) as { id: string; name: Localized; is_current: boolean }[]).map((v) => ({
      id: v.id,
      name: v.name,
      isCurrent: v.is_current,
    })),
  );
}
