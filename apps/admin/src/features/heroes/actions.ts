'use server';

import type { SupabaseClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { can } from '@/lib/auth/roles';
import { requireAdmin } from '@/lib/auth/session';
import type { DbError } from '@/lib/db/errors';
import type { FieldErrors } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { readHeroForm, toHeroWrite, validateHeroForm, type HeroFormValues } from './domain/heroForm';
import { readSkillForm, toSkillWrite, validateSkillForm, type SkillFormValues } from './domain/skillForm';
import { createHero, createSkill, deleteSkill, getHero, restoreHero, setHeroPublished, softDeleteHero, updateHero, updateSkill } from './repository';

/**
 * Hero & skill mutations. Each one re-checks the admin session and the `content.write`
 * capability on the server; RLS and the audit triggers then apply to the admin's own session.
 */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function writer(): Promise<SupabaseClient | null> {
  const { role } = await requireAdmin();
  if (!can(role, 'content.write')) return null;
  return createSupabaseServerClient();
}

function refreshHero(id: string) {
  revalidatePath('/', 'layout');
  revalidatePath('/heroes');
  revalidatePath(`/heroes/${id}`, 'layout');
}

// ---------- hero form ----------

export interface HeroFormState {
  status: 'idle' | 'saved' | 'invalid' | 'error';
  values: HeroFormValues;
  errors: FieldErrors;
  dbError: DbError | null;
  updatedAt: string | null;
  /** Changes on every submission so the form remounts with the returned values. */
  nonce: number;
}

const invalid = (prev: HeroFormState, values: HeroFormValues, errors: FieldErrors): HeroFormState => ({
  ...prev,
  status: 'invalid',
  values,
  errors,
  dbError: null,
  nonce: prev.nonce + 1,
});

const failed = (prev: HeroFormState, values: HeroFormValues, dbError: DbError): HeroFormState => ({
  ...prev,
  status: 'error',
  values,
  errors: dbError === 'duplicate' ? { id: 'invalid_choice' } : {},
  dbError,
  nonce: prev.nonce + 1,
});

export async function createHeroAction(prev: HeroFormState, fd: FormData): Promise<HeroFormState> {
  const db = await writer();
  const values = readHeroForm(fd);
  if (!db) return failed(prev, values, 'forbidden');
  const checked = validateHeroForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const result = await createHero(db, toHeroWrite(checked.value));
  if (!result.ok) return failed(prev, values, result.error);
  refreshHero(result.data.id);
  redirect(`/heroes/${result.data.id}?notice=created`);
}

export async function updateHeroAction(prev: HeroFormState, fd: FormData): Promise<HeroFormState> {
  const db = await writer();
  const heroId = String(fd.get('hero_id') ?? '');
  const expected = String(fd.get('expected_updated_at') ?? '');
  // The id is immutable: the hidden hero_id wins over anything posted in the id field.
  const values = { ...readHeroForm(fd), id: heroId };
  if (!db) return failed(prev, values, 'forbidden');
  if (!SLUG.test(heroId) || !expected) return failed(prev, values, 'not_found');
  const checked = validateHeroForm(values);
  if (!checked.ok) return invalid(prev, values, checked.errors);
  const result = await updateHero(db, heroId, expected, toHeroWrite(checked.value));
  if (!result.ok) return failed(prev, values, result.error);
  refreshHero(heroId);
  // Post/redirect/get: the page reloads with the stored row and shows the saved banner.
  redirect(`/heroes/${heroId}?notice=saved`);
}

// ---------- publish / trash / restore ----------

const HERO_OPS = ['publish', 'unpublish', 'trash', 'restore'] as const;
type HeroOp = (typeof HERO_OPS)[number];
const NOTICE: Record<HeroOp, string> = { publish: 'published', unpublish: 'unpublished', trash: 'trashed', restore: 'restored' };

export async function heroStatusAction(fd: FormData): Promise<void> {
  const heroId = String(fd.get('hero_id') ?? '');
  const op = String(fd.get('op') ?? '') as HeroOp;
  if (!SLUG.test(heroId) || !HERO_OPS.includes(op)) redirect('/heroes');
  const db = await writer();
  if (!db) redirect(`/heroes/${heroId}?error=forbidden`);
  const result =
    op === 'publish'
      ? await setHeroPublished(db, heroId, true)
      : op === 'unpublish'
        ? await setHeroPublished(db, heroId, false)
        : op === 'trash'
          ? await softDeleteHero(db, heroId)
          : await restoreHero(db, heroId);
  if (!result.ok) redirect(`/heroes/${heroId}?error=${result.error}`);
  refreshHero(heroId);
  redirect(`/heroes/${heroId}?notice=${NOTICE[op]}`);
}

// ---------- skills ----------

export interface SkillFormState {
  status: 'idle' | 'saved' | 'invalid' | 'error';
  values: SkillFormValues;
  errors: FieldErrors;
  dbError: DbError | null;
  skillId: string | null;
  updatedAt: string | null;
  nonce: number;
}

export async function saveSkillAction(prev: SkillFormState, fd: FormData): Promise<SkillFormState> {
  const db = await writer();
  const heroId = String(fd.get('hero_id') ?? '');
  const existingId = String(fd.get('skill_id') ?? '') || null;
  const expected = String(fd.get('expected_updated_at') ?? '');
  const values = readSkillForm(fd);
  const bump = { nonce: prev.nonce + 1, values };
  const fail = (dbError: DbError): SkillFormState => ({ ...prev, ...bump, status: 'error', errors: {}, dbError });

  if (!db) return fail('forbidden');
  if (!SLUG.test(heroId) || (existingId && !SLUG.test(existingId))) return fail('not_found');
  const checked = validateSkillForm(values);
  if (!checked.ok) return { ...prev, ...bump, status: 'invalid', errors: checked.errors, dbError: null };

  // Skills of a hero in the trash stay frozen until it is restored.
  const hero = await getHero(db, heroId);
  if (!hero.ok) return fail(hero.error);
  if (hero.data.deleted_at) return fail('not_found');

  const write = toSkillWrite(heroId, checked.value, existingId ?? undefined);
  const result = existingId ? await updateSkill(db, write, expected) : await createSkill(db, write);
  if (!result.ok) return fail(result.error);
  refreshHero(heroId);
  // Post/redirect/get, like hero saves: every card reloads from the stored rows.
  redirect(`/heroes/${heroId}/skills?notice=skill_saved#skill-${write.slot}`);
}

export async function deleteSkillAction(fd: FormData): Promise<void> {
  const heroId = String(fd.get('hero_id') ?? '');
  const skillId = String(fd.get('skill_id') ?? '');
  if (!SLUG.test(heroId) || !SLUG.test(skillId)) redirect('/heroes');
  const db = await writer();
  if (!db) redirect(`/heroes/${heroId}/skills?error=forbidden`);
  const hero = await getHero(db, heroId);
  if (!hero.ok || hero.data.deleted_at) redirect(`/heroes/${heroId}/skills?error=not_found`);
  const result = await deleteSkill(db, heroId, skillId);
  if (!result.ok) redirect(`/heroes/${heroId}/skills?error=${result.error}`);
  refreshHero(heroId);
  redirect(`/heroes/${heroId}/skills?notice=skill_deleted`);
}
