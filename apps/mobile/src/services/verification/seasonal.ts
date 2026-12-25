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
}

/** What the player's verification is worth now. */
export function evaluateSeasonalVerification(
  record: PlayerVerificationRecord | null,
  nowMs: number = Date.now(),
): VerificationSummary {
  if (!record) {
    return { record: null, effectiveStatus: 'unverified', daysRemaining: 0, needsSeasonalRenewal: false, permanent: false };
  }
  if (record.status !== 'approved' || !record.expiresAt) {
    return {
      record,
      effectiveStatus: record.status,
      daysRemaining: 0,
      needsSeasonalRenewal: record.status === 'expired',
      permanent: false,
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
    };
  }
  return {
    record,
    effectiveStatus: 'approved',
    daysRemaining: diffDays,
    needsSeasonalRenewal: diffDays <= 10,
    permanent: new Date(record.expiresAt).getUTCFullYear() >= FOR_GOOD_YEAR,
  };
}
