'use server';

import type { SupabaseClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { can } from '@/lib/auth/roles';
import { requireAdmin } from '@/lib/auth/session';
import type { DbError } from '@/lib/db/errors';
import type { FieldErrors } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { readCounterForm, toCounterWrite, validateCounterForm, type CounterFormValues } from './domain/counterForm';
import { createCounter, deleteCounter, updateCounter } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function writer(): Promise<SupabaseClient | null> {
  const { role } = await requireAdmin();
  if (!can(role, 'content.write')) return null;
  return createSupabaseServerClient();
}

function refreshCounters() {
  revalidatePath('/', 'layout');
  revalidatePath('/counters');
}

export interface CounterFormState {
  status: 'idle' | 'saved' | 'invalid' | 'error';
  values: CounterFormValues;
  errors: FieldErrors;
  dbError: DbError | null;
  nonce: number;
}

const invalid = (prev: CounterFormState, values: CounterFormValues, errors: FieldErrors): CounterFormState => ({
  ...prev,
  status: 'invalid',
  values,
  errors,
  dbError: null,
  nonce: prev.nonce + 1,
});

const failed = (prev: CounterFormState, values: CounterFormValues, dbError: DbError): CounterFormState => ({
  ...prev,
  status: 'error',
  values,
  errors: {},
  dbError,
  nonce: prev.nonce + 1,
});

export async function createCounterAction(prev: CounterFormState, fd: FormData): Promise<CounterFormState> {
  const db = await writer();
  const values = readCounterForm(fd);
  if (!db) return failed(prev, values, 'forbidden');
  const checked = validateCounterForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const result = await createCounter(db, toCounterWrite(checked.value));
  if (!result.ok) return failed(prev, values, result.error);
  refreshCounters();
  redirect('/counters?notice=created');
}

export async function updateCounterAction(prev: CounterFormState, fd: FormData): Promise<CounterFormState> {
  const db = await writer();
  const id = String(fd.get('counter_id') ?? '');
  const expected = String(fd.get('expected_updated_at') ?? '');
  const values = readCounterForm(fd);
  if (!db) return failed(prev, values, 'forbidden');
  if (!UUID.test(id) || !expected) return failed(prev, values, 'not_found');
  const checked = validateCounterForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const result = await updateCounter(db, id, expected, toCounterWrite(checked.value));
  if (!result.ok) return failed(prev, values, result.error);
  refreshCounters();
  redirect('/counters?notice=saved');
}

export async function deleteCounterAction(fd: FormData): Promise<void> {
  const id = String(fd.get('counter_id') ?? '');
  if (!UUID.test(id)) redirect('/counters');
  const db = await writer();
  if (!db) redirect('/counters?error=forbidden');
  const result = await deleteCounter(db, id);
  if (!result.ok) redirect(`/counters?error=${result.error}`);
  refreshCounters();
  redirect('/counters?notice=deleted');
}
