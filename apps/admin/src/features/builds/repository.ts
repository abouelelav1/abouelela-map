import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { GameVersionOption, Option } from '@/features/heroes/repository';
import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import type { BuildItemRow, BuildRow, BuildWrite } from './domain/buildForm';

export interface BuildOptions {
  heroes: Option[];
  items: Option[];
  emblems: Option[];
  spells: Option[];
  gameVersions: GameVersionOption[];
}

export async function listBuilds(db: SupabaseClient): Promise<Result<BuildRow[]>> {
  const { data, error } = await db
    .from('builds')
    .select('id,hero_id,author_id,title,notes,lane,emblem_id,emblem_talent_ids,battle_spell_id,is_public,data_source,game_version_id,created_at,updated_at,build_items(slot,item_id)')
    .order('updated_at', { ascending: false })
    .limit(500);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok((data ?? []) as unknown as BuildRow[]);
}

export async function getBuildOptions(db: SupabaseClient): Promise<Result<BuildOptions>> {
  const [heroes, items, emblems, spells, versions] = await Promise.all([
    db.from('heroes').select('id,name').is('deleted_at', null).order('id').limit(1000),
    db.from('items').select('id,name').order('id').limit(1000),
    db.from('emblems').select('id,name').order('id').limit(100),
    db.from('battle_spells').select('id,name').order('id').limit(100),
    db.from('game_versions').select('id,name,is_current').order('released_at', { ascending: false }),
  ]);
  const error = heroes.error ?? items.error ?? emblems.error ?? spells.error ?? versions.error;
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({
    heroes: (heroes.data ?? []) as Option[],
    items: (items.data ?? []) as Option[],
    emblems: (emblems.data ?? []) as Option[],
    spells: (spells.data ?? []) as Option[],
    gameVersions: ((versions.data ?? []) as { id: string; name: Localized; is_current: boolean }[]).map((v) => ({
      id: v.id,
      name: v.name,
      isCurrent: v.is_current,
    })),
  });
}

export async function createEditorialBuild(
  db: SupabaseClient,
  write: BuildWrite,
  items: BuildItemRow[],
): Promise<Result<{ id: string }>> {
  const { data, error } = await db.from('builds').insert(write).select('id').single();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const buildId = data.id as string;

  const { error: itemsError } = await db
    .from('build_items')
    .insert(items.map((it) => ({ build_id: buildId, slot: it.slot, item_id: it.item_id })));
  if (itemsError) {
    // Clean up orphaned build header if slot insertion fails.
    await db.from('builds').delete().eq('id', buildId);
    return fail(mapDbError(itemsError) ?? 'unknown');
  }
  return ok({ id: buildId });
}

export async function updateEditorialBuild(
  db: SupabaseClient,
  id: string,
  expectedUpdatedAt: string,
  write: BuildWrite,
  items: BuildItemRow[],
): Promise<Result<{ updatedAt: string }>> {
  const { data, error } = await db
    .from('builds')
    .update(write)
    .eq('id', id)
    .eq('data_source', 'editorial')
    .eq('updated_at', expectedUpdatedAt)
    .select('updated_at');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const updated = data?.[0];
  if (!data || data.length !== 1 || !updated) {
    const { data: current, error: readError } = await db.from('builds').select('id').eq('id', id).maybeSingle();
    if (readError) return fail(mapDbError(readError) ?? 'unknown');
    return fail(current ? 'conflict' : 'not_found');
  }

  const { error: delError } = await db.from('build_items').delete().eq('build_id', id);
  if (delError) return fail(mapDbError(delError) ?? 'unknown');

  const { error: insError } = await db
    .from('build_items')
    .insert(items.map((it) => ({ build_id: id, slot: it.slot, item_id: it.item_id })));
  if (insError) return fail(mapDbError(insError) ?? 'unknown');

  return ok({ updatedAt: updated.updated_at as string });
}

export async function setBuildPublic(db: SupabaseClient, id: string, isPublic: boolean): Promise<Result<null>> {
  const { data, error } = await db.from('builds').update({ is_public: isPublic }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data && data.length === 1 ? ok(null) : fail('not_found');
}

export async function deleteBuild(db: SupabaseClient, id: string): Promise<Result<null>> {
  const { data, error } = await db.from('builds').delete().eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data && data.length === 1 ? ok(null) : fail('not_found');
}
