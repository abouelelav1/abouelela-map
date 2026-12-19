import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import {
  STARTER_MISSIONS,
  type MissionCadence,
  type MissionEventKey,
  type ValidMissionInput,
} from './domain/missions';

export interface MissionRow {
  id: string;
  slug: string;
  title: Localized;
  description: Localized | null;
  cadence: MissionCadence;
  event_key: MissionEventKey;
  target_count: number;
  xp_reward: number;
  coins_reward: number;
  is_active: boolean;
  created_at: string;
}

export interface MissionsDashboardData {
  missions: MissionRow[];
  claimCounts: Map<string, number>;
  totalClaims: number;
}

export async function loadMissionsDashboard(db: SupabaseClient): Promise<Result<MissionsDashboardData>> {
  const [mRes, pRes] = await Promise.all([
    db
      .from('xp_missions')
      .select('id,slug,title,description,cadence,event_key,target_count,xp_reward,coins_reward,is_active,created_at')
      .order('is_active', { ascending: false })
      .order('cadence', { ascending: true })
      .order('xp_reward', { ascending: false }),
    db
      .from('user_mission_progress')
      .select('mission_id')
      .not('claimed_at', 'is', null),
  ]);

  if (mRes.error) return fail(mapDbError(mRes.error) ?? 'unknown');

  const claimCounts = new Map<string, number>();
  const claimedRows = (pRes.data ?? []) as { mission_id: string }[];
  for (const r of claimedRows) {
    claimCounts.set(r.mission_id, (claimCounts.get(r.mission_id) ?? 0) + 1);
  }

  return ok({
    missions: (mRes.data ?? []) as MissionRow[],
    claimCounts,
    totalClaims: claimedRows.length,
  });
}

export async function createMission(db: SupabaseClient, input: ValidMissionInput): Promise<Result<void>> {
  const { error } = await db.from('xp_missions').insert({
    slug: input.slug,
    title: { ar: input.titleAr, en: input.titleEn },
    description:
      input.descriptionAr || input.descriptionEn
        ? { ar: input.descriptionAr ?? input.titleAr, en: input.descriptionEn ?? input.titleEn }
        : null,
    cadence: input.cadence,
    event_key: input.eventKey,
    target_count: input.targetCount,
    xp_reward: input.xpReward,
    coins_reward: input.coinsReward,
    is_active: true,
  });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function toggleMissionActive(db: SupabaseClient, id: string, nextActive: boolean): Promise<Result<void>> {
  const { error } = await db.from('xp_missions').update({ is_active: nextActive }).eq('id', id);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function deleteMission(db: SupabaseClient, id: string): Promise<Result<void>> {
  const { error } = await db.from('xp_missions').delete().eq('id', id);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function seedStarterMissions(db: SupabaseClient): Promise<Result<void>> {
  const rows = STARTER_MISSIONS.map((m) => ({
    slug: m.slug,
    title: { ar: m.titleAr, en: m.titleEn },
    description: m.descriptionAr && m.descriptionEn ? { ar: m.descriptionAr, en: m.descriptionEn } : null,
    cadence: m.cadence,
    event_key: m.eventKey,
    target_count: m.targetCount,
    xp_reward: m.xpReward,
    coins_reward: m.coinsReward,
    is_active: true,
  }));
  const { error } = await db.from('xp_missions').upsert(rows, { onConflict: 'slug', ignoreDuplicates: true });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}
