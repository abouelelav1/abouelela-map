import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import { descriptionJson, type AchievementCategory, type ValidAchievementInput } from './domain/achievements';

export interface AchievementRow {
  id: string;
  slug: string;
  title: Localized;
  description: Localized | null;
  category: AchievementCategory;
  icon_url: string | null;
  coins_reward: number;
  xp_reward: number;
  is_active: boolean;
  sort_order: number;
}

export interface AchievementsDashboardData {
  achievements: AchievementRow[];
  earnedCounts: Map<string, number>;
  totalEarned: number;
}

export async function loadAchievementsDashboard(db: SupabaseClient): Promise<Result<AchievementsDashboardData>> {
  const [aRes, eRes] = await Promise.all([
    db
      .from('achievements')
      .select('id,slug,title,description,category,icon_url,coins_reward,xp_reward,is_active,sort_order')
      .order('sort_order', { ascending: true })
      .order('slug', { ascending: true }),
    db.from('user_achievements').select('achievement_id'),
  ]);
  if (aRes.error) return fail(mapDbError(aRes.error) ?? 'unknown');
  const earnedRows = (eRes.data ?? []) as { achievement_id: string }[];
  const earnedCounts = new Map<string, number>();
  for (const r of earnedRows) earnedCounts.set(r.achievement_id, (earnedCounts.get(r.achievement_id) ?? 0) + 1);
  return ok({ achievements: (aRes.data ?? []) as AchievementRow[], earnedCounts, totalEarned: earnedRows.length });
}

function row(input: ValidAchievementInput) {
  return {
    slug: input.slug,
    title: { ar: input.titleAr, en: input.titleEn },
    description: descriptionJson(input),
    category: input.category,
    icon_url: input.iconUrl,
    coins_reward: input.coinsReward,
    xp_reward: input.xpReward,
    sort_order: input.sortOrder,
  };
}

export async function createAchievement(db: SupabaseClient, input: ValidAchievementInput): Promise<Result<void>> {
  const { error } = await db.from('achievements').insert({ ...row(input), is_active: true });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

/** Edits an achievement. Changing a reward only affects players who earn it from now on. */
export async function updateAchievement(db: SupabaseClient, id: string, input: ValidAchievementInput): Promise<Result<void>> {
  const { data, error } = await db.from('achievements').update(row(input)).eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}

export async function setAchievementActive(db: SupabaseClient, id: string, active: boolean): Promise<Result<void>> {
  const { error } = await db.from('achievements').update({ is_active: active }).eq('id', id);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}
