import {
  mapMissionError,
  type ClientMissionEvent,
  type MissionActionError,
  type MissionCadence,
  type MissionEventKey,
  type MissionLocalizedText,
  type MissionWithProgress,
} from '@/domain/missions/rules';
import { getSupabaseClient } from '@/lib/supabase';

export class MissionActionFailure extends Error {
  constructor(readonly code: MissionActionError) {
    super(code);
    this.name = 'MissionActionFailure';
  }
}

function asLocalized(raw: unknown, fallback = ''): MissionLocalizedText {
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const ar = typeof o.ar === 'string' ? o.ar : fallback;
    const en = typeof o.en === 'string' ? o.en : ar || fallback;
    return { ar: ar || en, en: en || ar };
  }
  return { ar: fallback, en: fallback };
}

function asOptionalLocalized(raw: unknown): MissionLocalizedText | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = asLocalized(raw);
  return parsed.ar || parsed.en ? parsed : null;
}

export async function recordMissionEvent(eventKey: ClientMissionEvent): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return 0;
  const { data, error } = await supabase.rpc('record_mission_event', { p_event_key: eventKey });
  if (error) return 0;
  return Number(data ?? 0);
}

export async function fetchMissionsWithProgress(userId: string | null): Promise<MissionWithProgress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const [missionsRes, dailyKeyRes, weeklyKeyRes, seasonKeyRes] = await Promise.all([
    supabase
      .from('xp_missions')
      .select('id,slug,title,description,cadence,event_key,target_count,xp_reward,coins_reward')
      .eq('is_active', true)
      .order('xp_reward', { ascending: false }),
    supabase.rpc('mission_period_key', { p_cadence: 'daily' }),
    supabase.rpc('mission_period_key', { p_cadence: 'weekly' }),
    supabase.rpc('mission_period_key', { p_cadence: 'season' }),
  ]);

  // A failed period or progress read must not look like zero progress.
  const failed = [missionsRes, dailyKeyRes, weeklyKeyRes, seasonKeyRes].find((r) => r.error)?.error;
  if (failed) throw new MissionActionFailure(mapMissionError(failed));

  const periodByCadence: Record<MissionCadence, string> = {
    daily: String(dailyKeyRes.data ?? ''),
    weekly: String(weeklyKeyRes.data ?? ''),
    season: String(seasonKeyRes.data ?? ''),
  };

  const progressMap = new Map<string, { progress: number; completedAt: string | null; claimedAt: string | null }>();
  if (userId) {
    const keys = Object.values(periodByCadence).filter(Boolean);
    if (keys.length) {
      const pRes = await supabase
        .from('user_mission_progress')
        .select('mission_id,period_key,progress,completed_at,claimed_at')
        .eq('user_id', userId)
        .in('period_key', keys);
      if (pRes.error) throw new MissionActionFailure(mapMissionError(pRes.error));

      for (const row of (pRes.data ?? []) as Record<string, unknown>[]) {
        const key = `${String(row.mission_id)}::${String(row.period_key)}`;
        progressMap.set(key, {
          progress: Number(row.progress ?? 0),
          completedAt: row.completed_at ? String(row.completed_at) : null,
          claimedAt: row.claimed_at ? String(row.claimed_at) : null,
        });
      }
    }
  }

  // An account is verified once, so a new season must not ask a verified player for it again.
  let verified = false;
  if (userId) {
    const { data } = await supabase.rpc('has_active_verification', { p_user_id: userId });
    verified = data === true;
  }

  const missions = ((missionsRes.data ?? []) as Record<string, unknown>[]).map((row) => {
    const id = String(row.id);
    const cadence = String(row.cadence ?? 'daily') as MissionCadence;
    const periodKey = periodByCadence[cadence];
    const prog = progressMap.get(`${id}::${periodKey}`);
    return {
      id,
      slug: String(row.slug ?? ''),
      title: asLocalized(row.title, 'XP Mission'),
      description: asOptionalLocalized(row.description),
      cadence,
      eventKey: String(row.event_key ?? 'daily_login') as MissionEventKey,
      targetCount: Number(row.target_count ?? 1),
      xpReward: Number(row.xp_reward ?? 10),
      coinsReward: Number(row.coins_reward ?? 0),
      progress: prog?.progress ?? 0,
      completedAt: prog?.completedAt ?? null,
      claimedAt: prog?.claimedAt ?? null,
    };
  });
  return missions.filter((m) => !(verified && m.eventKey === 'verify_profile' && !m.completedAt));
}

export async function claimMissionReward(missionId: string): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new MissionActionFailure('offline');

  const { data, error } = await supabase.rpc('claim_mission_reward', { p_mission_id: missionId });
  if (error) throw new MissionActionFailure(mapMissionError(error));
  return Number(data ?? 0);
}
