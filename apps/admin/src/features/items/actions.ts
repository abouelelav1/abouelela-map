'use server';

import type { SupabaseClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { can } from '@/lib/auth/roles';
import { requireAdmin } from '@/lib/auth/session';
import type { DbError } from '@/lib/db/errors';
import type { FieldErrors } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { readItemForm, toItemWrite, validateItemForm, type ItemFormValues } from './domain/itemForm';
import { createItem, deleteItem, setItemPublished, updateItem } from './repository';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function writer(): Promise<SupabaseClient | null> {
  const { role } = await requireAdmin();
  if (!can(role, 'content.write')) return null;
  return createSupabaseServerClient();
}

function refreshItems(id?: string) {
  revalidatePath('/', 'layout');
  revalidatePath('/items');
  if (id) revalidatePath(`/items/${id}`);
}

export interface ItemFormState {
  status: 'idle' | 'saved' | 'invalid' | 'error';
  values: ItemFormValues;
  errors: FieldErrors;
  dbError: DbError | null;
  updatedAt: string | null;
  nonce: number;
}

const invalid = (prev: ItemFormState, values: ItemFormValues, errors: FieldErrors): ItemFormState => ({
  ...prev,
  status: 'invalid',
  values,
  errors,
  dbError: null,
  nonce: prev.nonce + 1,
});

const failed = (prev: ItemFormState, values: ItemFormValues, dbError: DbError): ItemFormState => ({
  ...prev,
  status: 'error',
  values,
  errors: dbError === 'duplicate' ? { id: 'invalid_choice' } : {},
  dbError,
  nonce: prev.nonce + 1,
});

export async function createItemAction(prev: ItemFormState, fd: FormData): Promise<ItemFormState> {
  const db = await writer();
  const values = readItemForm(fd);
  if (!db) return failed(prev, values, 'forbidden');
  const checked = validateItemForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const result = await createItem(db, toItemWrite(checked.value));
  if (!result.ok) return failed(prev, values, result.error);
  refreshItems(result.data.id);
  redirect(`/items/${result.data.id}?notice=created`);
}

export async function updateItemAction(prev: ItemFormState, fd: FormData): Promise<ItemFormState> {
  const db = await writer();
  const itemId = String(fd.get('item_id') ?? '');
  const expected = String(fd.get('expected_updated_at') ?? '');
  const values = { ...readItemForm(fd), id: itemId };
  if (!db) return failed(prev, values, 'forbidden');
  if (!SLUG.test(itemId) || !expected) return failed(prev, values, 'not_found');
  const checked = validateItemForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const result = await updateItem(db, itemId, expected, toItemWrite(checked.value));
  if (!result.ok) return failed(prev, values, result.error);
  refreshItems(itemId);
  redirect(`/items/${itemId}?notice=saved`);
}

export async function toggleItemPublishAction(fd: FormData): Promise<void> {
  const itemId = String(fd.get('item_id') ?? '');
  const next = String(fd.get('publish') ?? '') === '1';
  const returnTo = String(fd.get('return_to') ?? '/items');
  const safeBase = returnTo === `/items/${itemId}` ? returnTo : '/items';
  if (!SLUG.test(itemId)) redirect('/items');
  const db = await writer();
  if (!db) redirect(`${safeBase}?error=forbidden`);
  const result = await setItemPublished(db, itemId, next);
  if (!result.ok) redirect(`${safeBase}?error=${result.error}`);
  refreshItems(itemId);
  redirect(`${safeBase}?notice=${next ? 'published' : 'unpublished'}`);
}

export async function deleteItemAction(fd: FormData): Promise<void> {
  const itemId = String(fd.get('item_id') ?? '');
  if (!SLUG.test(itemId)) redirect('/items');
  const db = await writer();
  if (!db) redirect(`/items/${itemId}?error=forbidden`);
  const result = await deleteItem(db, itemId);
  if (!result.ok) redirect(`/items/${itemId}?error=${result.error}`);
  refreshItems(itemId);
  redirect('/items?notice=deleted');
}
