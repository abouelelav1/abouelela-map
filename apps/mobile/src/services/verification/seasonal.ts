/**
 * Pure seasonal-verification rules (no storage, no network) so they run in unit tests and on any
 * screen. The server decides with player_verifications.expires_at; this mirrors it for the UI.
 */
export const SEASON_VERIFICATION_DAYS = 90;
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
}

/** Computes effective status and remaining days against the 90-day seasonal expiry rule. */
export function evaluateSeasonalVerification(
  record: PlayerVerificationRecord | null,
  nowMs: number = Date.now(),
): VerificationSummary {
  if (!record) {
    return { record: null, effectiveStatus: 'unverified', daysRemaining: 0, needsSeasonalRenewal: false };
  }
  if (record.status !== 'approved' || !record.expiresAt) {
    return {
      record,
      effectiveStatus: record.status,
      daysRemaining: 0,
      needsSeasonalRenewal: record.status === 'expired',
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
    };
  }
  return {
    record,
    effectiveStatus: 'approved',
    daysRemaining: diffDays,
    needsSeasonalRenewal: diffDays <= 10,
  };
}
