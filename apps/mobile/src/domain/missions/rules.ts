export type MissionCadence = 'daily' | 'weekly' | 'season';

export type ClientMissionEvent =
  | 'daily_login'
  | 'open_hero'
  | 'view_counter'
  | 'save_build'
  | 'share_build'
  | 'complete_draft';

export type MissionEventKey = ClientMissionEvent | 'tournament_match_played' | 'verify_profile';

export type MissionState = 'in_progress' | 'claimable' | 'claimed';

export interface MissionLocalizedText {
  ar: string;
  en: string;
}

export interface MissionWithProgress {
  id: string;
  slug: string;
  title: MissionLocalizedText;
  description: MissionLocalizedText | null;
  cadence: MissionCadence;
  eventKey: MissionEventKey;
  targetCount: number;
  xpReward: number;
  /** Earn-only Coins paid with the XP (0 = XP only). */
  coinsReward: number;
  progress: number;
  completedAt: string | null;
  claimedAt: string | null;
}

export type MissionActionError =
  | 'offline'
  | 'signed_out'
  | 'not_completed'
  | 'already_claimed'
  | 'not_found'
  | 'unknown';

export const CLIENT_MISSION_EVENTS: readonly ClientMissionEvent[] = [
  'daily_login',
  'open_hero',
  'view_counter',
  'save_build',
  'share_build',
  'complete_draft',
] as const;

export function getMissionState(m: Pick<MissionWithProgress, 'progress' | 'targetCount' | 'completedAt' | 'claimedAt'>): MissionState {
  if (m.claimedAt) return 'claimed';
  if (m.completedAt || m.progress >= m.targetCount) return 'claimable';
  return 'in_progress';
}

export function getMissionProgressPercent(progress: number, targetCount: number): number {
  if (targetCount <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((progress / targetCount) * 100)));
}

/** Claimable first, then in_progress, then claimed. */
export function sortMissionsForDisplay(items: readonly MissionWithProgress[]): MissionWithProgress[] {
  const rank: Record<MissionState, number> = { claimable: 0, in_progress: 1, claimed: 2 };
  return [...items].sort((a, b) => {
    const diff = rank[getMissionState(a)] - rank[getMissionState(b)];
    if (diff !== 0) return diff;
    return b.xpReward - a.xpReward;
  });
}

export function summarizeMissionXp(items: readonly MissionWithProgress[]): {
  claimedXp: number;
  claimableCount: number;
  completedCount: number;
} {
  let claimedXp = 0;
  let claimableCount = 0;
  let completedCount = 0;
  for (const m of items) {
    const st = getMissionState(m);
    if (st === 'claimed') {
      claimedXp += m.xpReward;
      completedCount += 1;
    } else if (st === 'claimable') {
      claimableCount += 1;
      completedCount += 1;
    }
  }
  return { claimedXp, claimableCount, completedCount };
}

export function mapMissionError(error: { message?: string | null } | null | undefined): MissionActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('not completed yet')) return 'not_completed';
  if (msg.includes('already claimed')) return 'already_claimed';
  if (msg.includes('mission not found')) return 'not_found';
  return 'unknown';
}
