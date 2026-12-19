import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import { FUNNELS, type DailyActive, type FunnelStep, type RetentionRow } from './domain/analytics';

export interface AnalyticsDashboard {
  daily: DailyActive[];
  topEvents: { name: string; events: number; installs: number }[];
  topScreens: { screen: string; views: number; installs: number; exits: number }[];
  retention: RetentionRow[];
  funnels: { key: string; ar: string; en: string; steps: FunnelStep[] }[];
}

/** Admin-only aggregates (the database checks the role). Never reads raw events. */
export async function loadAnalyticsDashboard(db: SupabaseClient, days = 30): Promise<Result<AnalyticsDashboard>> {
  const [daily, events, screens, retention, ...funnels] = await Promise.all([
    db.rpc('analytics_daily_active', { p_days: days }),
    db.rpc('analytics_top_events', { p_days: days, p_limit: 15 }),
    db.rpc('analytics_top_screens', { p_days: days, p_limit: 15 }),
    db.rpc('analytics_retention', { p_cohort_days: Math.max(days, 35) }),
    ...FUNNELS.map((f) => db.rpc('analytics_funnel', { p_steps: f.steps, p_days: days })),
  ]);
  const firstError = [daily, events, screens, retention, ...funnels].find((r) => r.error)?.error;
  if (firstError) return fail(mapDbError(firstError) ?? 'unknown');
  return ok({
    daily: (daily.data ?? []) as DailyActive[],
    topEvents: (events.data ?? []) as AnalyticsDashboard['topEvents'],
    topScreens: (screens.data ?? []) as AnalyticsDashboard['topScreens'],
    retention: (retention.data ?? []) as RetentionRow[],
    funnels: FUNNELS.map((f, i) => ({ key: f.key, ar: f.ar, en: f.en, steps: (funnels[i]?.data ?? []) as FunnelStep[] })),
  });
}
