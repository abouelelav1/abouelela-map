import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import type { HeroRow, HeroWrite } from './domain/heroForm';
import type { HeroListItem } from './domain/heroList';
import type { SkillRow, SkillWrite } from './domain/skillForm';

/**
 * Heroes & skills data access for the admin. Runs as the signed-in admin (anon key + session),
 * so RLS (`is_admin()`) authorises every write and the audit triggers record the actor.
 */

const LIST_COLUMNS = 'id,name,title,roles,lanes,difficulty,tier,is_meta,is_published,deleted_at,updated_at,game_version_id,hero_skills(count)';

interface ListRow {
  id: string;
  name: Localized;
  title: Localized;
  roles: HeroListItem['roles'];
  lanes: HeroListItem['lanes'];
  difficulty: HeroListItem['difficulty'];
  tier: HeroListItem['tier'];
  is_meta: boolean;
  is_published: boolean;
  deleted_at: string | null;
  updated_at: string;
  game_version_id: string;
  hero_skills: { count: number }[] | null;
}

export async function listHeroes(db: SupabaseClient): Promise<Result<HeroListItem[]>> {
  const { data, error } = await db.from('heroes').select(LIST_COLUMNS).order('id').limit(1000);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok(
    (data as unknown as ListRow[]).map((r) => ({
      id: r.id,
      name: r.name,
      title: r.title,
      roles: r.roles,
      lanes: r.lanes,
      difficulty: r.difficulty,
      tier: r.tier,
      isMeta: r.is_meta,
      isPublished: r.is_published,
      deletedAt: r.deleted_at,
      updatedAt: r.updated_at,
      gameVersionId: r.game_version_id,
      skillCount: r.hero_skills?.[0]?.count ?? 0,
    })),
  );
}

export async function getHero(db: SupabaseClient, id: string): Promise<Result<HeroRow>> {
  const { data, error } = await db.from('heroes').select('*').eq('id', id).maybeSingle();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data ? ok(data as HeroRow) : fail('not_found');
}

export async function createHero(db: SupabaseClient, write: HeroWrite): Promise<Result<{ id: string; updatedAt: string }>> {
  const { data, error } = await db.from('heroes').insert(write).select('id,updated_at').single();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({ id: data.id as string, updatedAt: data.updated_at as string });
}

/** Writes only when the row is unchanged since `expectedUpdatedAt` (optimistic locking). */
async function guardedUpdate(
  db: SupabaseClient,
  table: 'heroes' | 'hero_skills',
  id: string,
  expectedUpdatedAt: string,
  patch: Record<string, unknown>,
  scope: { eq?: Record<string, string>; liveOnly?: boolean } = {},
): Promise<Result<{ updatedAt: string }>> {
  let query = db.from(table).update(patch).eq('id', id).eq('updated_at', expectedUpdatedAt);
  for (const [column, value] of Object.entries(scope.eq ?? {})) query = query.eq(column, value);
  if (scope.liveOnly) query = query.is('deleted_at', null);
  const { data, error } = await query.select('updated_at');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  if (data && data.length === 1) return ok({ updatedAt: data[0]!.updated_at as string });
  // Nothing matched: gone, deleted, or changed by someone else in the meantime.
  const { data: current, error: readError } = await db.from(table).select('id').eq('id', id).maybeSingle();
  if (readError) return fail(mapDbError(readError) ?? 'unknown');
  return fail(current ? 'conflict' : 'not_found');
}

export function updateHero(db: SupabaseClient, id: string, expectedUpdatedAt: string, write: HeroWrite) {
  // The id (slug) is immutable after creation: images, builds and offline data reference it.
  const { id: _id, ...patch } = write;
  return guardedUpdate(db, 'heroes', id, expectedUpdatedAt, patch, { liveOnly: true });
}

async function setHeroFields(db: SupabaseClient, id: string, patch: Record<string, unknown>, whereDeleted: boolean): Promise<Result<null>> {
  let query = db.from('heroes').update(patch).eq('id', id);
  query = whereDeleted ? query.not('deleted_at', 'is', null) : query.is('deleted_at', null);
  const { data, error } = await query.select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data && data.length === 1 ? ok(null) : fail('not_found');
}

export const setHeroPublished = (db: SupabaseClient, id: string, published: boolean) => setHeroFields(db, id, { is_published: published }, false);
export const softDeleteHero = (db: SupabaseClient, id: string) => setHeroFields(db, id, { deleted_at: new Date().toISOString() }, false);
export const restoreHero = (db: SupabaseClient, id: string) => setHeroFields(db, id, { deleted_at: null }, true);

export interface Option {
  id: string;
  name: Localized;
}

export interface GameVersionOption extends Option {
  isCurrent: boolean;
}

export interface HeroFormOptions {
  emblems: Option[];
  spells: Option[];
  gameVersions: GameVersionOption[];
}

export async function getHeroFormOptions(db: SupabaseClient): Promise<Result<HeroFormOptions>> {
  const [emblems, spells, versions] = await Promise.all([
    db.from('emblems').select('id,name').order('id'),
    db.from('battle_spells').select('id,name').order('id'),
    db.from('game_versions').select('id,name,is_current').order('released_at', { ascending: false }),
  ]);
  const error = emblems.error ?? spells.error ?? versions.error;
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({
    emblems: (emblems.data ?? []) as Option[],
    spells: (spells.data ?? []) as Option[],
    gameVersions: ((versions.data ?? []) as { id: string; name: Localized; is_current: boolean }[]).map((v) => ({
      id: v.id,
      name: v.name,
      isCurrent: v.is_current,
    })),
  });
}

export async function listSkills(db: SupabaseClient, heroId: string): Promise<Result<SkillRow[]>> {
  const { data, error } = await db.from('hero_skills').select('*').eq('hero_id', heroId);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok(data as SkillRow[]);
}

export async function createSkill(db: SupabaseClient, write: SkillWrite): Promise<Result<{ updatedAt: string }>> {
  const { data, error } = await db.from('hero_skills').insert(write).select('updated_at').single();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({ updatedAt: data.updated_at as string });
}

export function updateSkill(db: SupabaseClient, write: SkillWrite, expectedUpdatedAt: string) {
  // Slot and owner never move: a different slot is a different skill.
  const { id, hero_id: heroId, slot, ...patch } = write;
  return guardedUpdate(db, 'hero_skills', id, expectedUpdatedAt, patch, { eq: { hero_id: heroId, slot } });
}

export async function deleteSkill(db: SupabaseClient, heroId: string, skillId: string): Promise<Result<null>> {
  const { data, error } = await db.from('hero_skills').delete().eq('id', skillId).eq('hero_id', heroId).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data && data.length === 1 ? ok(null) : fail('not_found');
}
