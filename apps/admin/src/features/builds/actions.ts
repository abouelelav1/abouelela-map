'use server';

import type { SupabaseClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { can } from '@/lib/auth/roles';
import { requireAdmin } from '@/lib/auth/session';
import type { DbError } from '@/lib/db/errors';
import type { FieldErrors } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { readBuildForm, toBuildWrite, validateBuildForm, type BuildFormValues } from './domain/buildForm';
import { createEditorialBuild, deleteBuild, setBuildPublic, updateEditorialBuild } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function writer(): Promise<SupabaseClient | null> {
  const { role } = await requireAdmin();
  if (!can(role, 'content.write')) return null;
  return createSupabaseServerClient();
}

function refreshBuilds() {
  revalidatePath('/', 'layout');
  revalidatePath('/builds');
}

export interface BuildFormState {
  status: 'idle' | 'saved' | 'invalid' | 'error';
  values: BuildFormValues;
  errors: FieldErrors;
  dbError: DbError | null;
  nonce: number;
}

const invalid = (prev: BuildFormState, values: BuildFormValues, errors: FieldErrors): BuildFormState => ({
  ...prev,
  status: 'invalid',
  values,
  errors,
  dbError: null,
  nonce: prev.nonce + 1,
});

const failed = (prev: BuildFormState, values: BuildFormValues, dbError: DbError): BuildFormState => ({
  ...prev,
  status: 'error',
  values,
  errors: {},
  dbError,
  nonce: prev.nonce + 1,
});

export async function createBuildAction(prev: BuildFormState, fd: FormData): Promise<BuildFormState> {
  const db = await writer();
  const values = readBuildForm(fd);
  if (!db) return failed(prev, values, 'forbidden');
  const checked = validateBuildForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const { build, items } = toBuildWrite(checked.value);
  const result = await createEditorialBuild(db, build, items);
  if (!result.ok) return failed(prev, values, result.error);
  refreshBuilds();
  redirect('/builds?notice=created');
}

export async function updateBuildAction(prev: BuildFormState, fd: FormData): Promise<BuildFormState> {
  const db = await writer();
  const id = String(fd.get('build_id') ?? '');
  const expected = String(fd.get('expected_updated_at') ?? '');
  const values = readBuildForm(fd);
  if (!db) return failed(prev, values, 'forbidden');
  if (!UUID.test(id) || !expected) return failed(prev, values, 'not_found');
  const checked = validateBuildForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const { build, items } = toBuildWrite(checked.value);
  const result = await updateEditorialBuild(db, id, expected, build, items);
  if (!result.ok) return failed(prev, values, result.error);
  refreshBuilds();
  redirect('/builds?notice=saved');
}

export async function toggleBuildPublicAction(fd: FormData): Promise<void> {
  const id = String(fd.get('build_id') ?? '');
  const next = String(fd.get('publish') ?? '') === '1';
  if (!UUID.test(id)) redirect('/builds');
  const db = await writer();
  if (!db) redirect('/builds?error=forbidden');
  const result = await setBuildPublic(db, id, next);
  if (!result.ok) redirect(`/builds?error=${result.error}`);
  refreshBuilds();
  redirect(`/builds?notice=${next ? 'published' : 'unpublished'}`);
}

export async function deleteBuildAction(fd: FormData): Promise<void> {
  const id = String(fd.get('build_id') ?? '');
  if (!UUID.test(id)) redirect('/builds');
  const db = await writer();
  if (!db) redirect('/builds?error=forbidden');
  const result = await deleteBuild(db, id);
  if (!result.ok) redirect(`/builds?error=${result.error}`);
  refreshBuilds();
  redirect('/builds?notice=deleted');
}
