import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { GameVersionOption, Option } from '@/features/heroes/repository';
import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import type { CounterRow, CounterWrite } from './domain/counterForm';

export interface CounterOptions {
  heroes: Option[];
  gameVersions: GameVersionOption[];
}

export async function listCounters(db: SupabaseClient): Promise<Result<CounterRow[]>> {
  const { data, error } = await db
    .from('hero_counters')
    .select('id,hero_id,counter_hero_id,effectiveness,reason,key_skill_ids,recommended_item_ids,mistakes_to_avoid,data_source,game_version_id,is_published,created_at,updated_at')
    .order('hero_id')
    .order('effectiveness', { ascending: false })
    .limit(1000);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok((data ?? []) as CounterRow[]);
}

export async function getCounterOptions(db: SupabaseClient): Promise<Result<CounterOptions>> {
  const [heroes, versions] = await Promise.all([
    db.from('heroes').select('id,name').is('deleted_at', null).order('id').limit(1000),
    db.from('game_versions').select('id,name,is_current').order('released_at', { ascending: false }),
  ]);
  const error = heroes.error ?? versions.error;
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({
    heroes: (heroes.data ?? []) as Option[],
    gameVersions: ((versions.data ?? []) as { id: string; name: Localized; is_current: boolean }[]).map((v) => ({
      id: v.id,
      name: v.name,
      isCurrent: v.is_current,
    })),
  });
}

export async function createCounter(db: SupabaseClient, write: CounterWrite): Promise<Result<{ id: string }>> {
  const { data, error } = await db.from('hero_counters').insert(write).select('id').single();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({ id: data.id as string });
}

export async function updateCounter(
  db: SupabaseClient,
  id: string,
  expectedUpdatedAt: string,
  write: CounterWrite,
): Promise<Result<{ updatedAt: string }>> {
  const { data, error } = await db
    .from('hero_counters')
    .update(write)
    .eq('id', id)
    .eq('updated_at', expectedUpdatedAt)
    .select('updated_at');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const updated = data?.[0];
  if (data && data.length === 1 && updated) return ok({ updatedAt: updated.updated_at as string });

  const { data: current, error: readError } = await db.from('hero_counters').select('id').eq('id', id).maybeSingle();
  if (readError) return fail(mapDbError(readError) ?? 'unknown');
  return fail(current ? 'conflict' : 'not_found');
}

export async function deleteCounter(db: SupabaseClient, id: string): Promise<Result<null>> {
  const { data, error } = await db.from('hero_counters').delete().eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return data && data.length === 1 ? ok(null) : fail('not_found');
}
