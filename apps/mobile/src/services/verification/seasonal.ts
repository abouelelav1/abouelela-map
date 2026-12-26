/**
 * Pure verification rules (no storage, no network) so they run in unit tests and on any screen. An account
 * is verified once (migration 055): the server then sets `expires_at` to 2099. A request approved before
 * that, on a server without the migration, still has its 90 days.
 */
const FOR_GOOD_YEAR = 2090;
export type VerificationStatus = 'unverified' | 'pending' | 'approved' | 'rejected' | 'expired';

export interface PlayerVerificationRecord {
  id?: string;
  mlbbPlayerId: string;
  mlbbServerId: string;
  totalMatches: number;
  preferredRoles: string[];
  favoriteHeroIds: string[];
  screenshotUrl: string;
  status: VerificationStatus;
  verifiedAt?: string | null;
  expiresAt?: string | null;
  reviewerNotes?: string | null;
  updatedAt: string;
}

export interface VerificationSummary {
  record: PlayerVerificationRecord | null;
  effectiveStatus: VerificationStatus;
  daysRemaining: number;
  needsSeasonalRenewal: boolean;
  /** Verified for good: nothing left to do. */
  permanent: boolean;
  season: SeasonState;
}

/** The green check: `done` this season, or where the request to renew it stands. */
export interface SeasonState {
  done: boolean;
  request: 'none' | 'pending' | 'rejected';
  notes: string | null;
}
const NO_SEASON: SeasonState = { done: false, request: 'none', notes: null };

/** The season of the missions: a quarter of the year in Cairo. The server decides the check; this only picks the words. */
export function seasonKey(at: number | string): string {
  const cairo = new Date(new Date(at).getTime() + 2 * 60 * 60 * 1000);
  return `${cairo.getUTCFullYear()}-Q${Math.floor(cairo.getUTCMonth() / 3) + 1}`;
}

/** All requests, newest first. A renewal that waits or was refused never takes the verification away. */
export function summarizeVerifications(records: readonly PlayerVerificationRecord[], nowMs: number = Date.now()): VerificationSummary {
  const at = records.findIndex((r) => evaluateSeasonalVerification(r, nowMs).effectiveStatus === 'approved');
  if (at < 0) return evaluateSeasonalVerification(records[0] ?? null, nowMs);
  const active = records[at]!;
  const newer = at > 0 ? records[0]! : null;
  const done = Boolean(active.verifiedAt) && seasonKey(active.verifiedAt!) === seasonKey(nowMs);
  const request = newer?.status === 'pending' || newer?.status === 'rejected' ? newer.status : 'none';
  return { ...evaluateSeasonalVerification(active, nowMs), season: { done, request: done ? 'none' : request, notes: request === 'rejected' ? (newer?.reviewerNotes ?? null) : null } };
}

/** What the player's verification is worth now. */
export function evaluateSeasonalVerification(
  record: PlayerVerificationRecord | null,
  nowMs: number = Date.now(),
): VerificationSummary {
  if (!record) {
    return { record: null, effectiveStatus: 'unverified', daysRemaining: 0, needsSeasonalRenewal: false, permanent: false, season: NO_SEASON };
  }
  if (record.status !== 'approved' || !record.expiresAt) {
    return {
      record,
      effectiveStatus: record.status,
      daysRemaining: 0,
      needsSeasonalRenewal: record.status === 'expired',
      permanent: false,
      season: NO_SEASON,
    };
  }
  const expiresMs = new Date(record.expiresAt).getTime();
  const diffDays = Math.ceil((expiresMs - nowMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      record: { ...record, status: 'expired' },
      effectiveStatus: 'expired',
      daysRemaining: 0,
      needsSeasonalRenewal: true,
      permanent: false,
      season: NO_SEASON,
    };
  }
  return {
    record,
    effectiveStatus: 'approved',
    daysRemaining: diffDays,
    needsSeasonalRenewal: diffDays <= 10,
    permanent: new Date(record.expiresAt).getUTCFullYear() >= FOR_GOOD_YEAR,
    season: NO_SEASON,
  };
}
