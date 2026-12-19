/** Account suspension as the player sees it (set by admins, migration 021). */
export interface AccountStatus {
  suspended: boolean;
  until: string | null;
  reason: string | null;
}

export const ACTIVE_ACCOUNT: AccountStatus = { suspended: false, until: null, reason: null };

/** Reads one row of `my_account_status()`; anything unexpected counts as active (the server still blocks). */
export function parseAccountStatus(raw: unknown, now: Date = new Date()): AccountStatus {
  const row = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | null | undefined;
  if (!row || row.suspended !== true) return ACTIVE_ACCOUNT;
  const until = typeof row.suspended_until === 'string' ? row.suspended_until : null;
  if (until && Number.isFinite(Date.parse(until)) && Date.parse(until) <= now.getTime()) return ACTIVE_ACCOUNT;
  const reason = typeof row.reason === 'string' && row.reason.trim() ? row.reason.trim() : null;
  return { suspended: true, until, reason };
}

/** Whole days left (rounded up), or null for "until the team lifts it". */
export function suspensionDaysLeft(status: AccountStatus, now: Date = new Date()): number | null {
  if (!status.suspended || !status.until) return null;
  const ms = Date.parse(status.until) - now.getTime();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

/** True when a server error means "your account is suspended". */
export function isSuspendedError(error: unknown): boolean {
  const e = (error ?? {}) as { hint?: unknown; message?: unknown };
  return e.hint === 'account_suspended' || (typeof e.message === 'string' && /account suspended/i.test(e.message));
}
