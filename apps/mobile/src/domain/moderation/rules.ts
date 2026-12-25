/** Reports and blocks (migration 039). */
export const REPORT_REASONS = ['harassment', 'hate', 'sexual', 'spam', 'cheating', 'impersonation', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** What can be reported: a player by number, an LFG post, a team, or a community post or comment by id. */
export type ReportTarget =
  | { type: 'player'; playerNumber: number }
  | { type: 'lfg_post'; id: string }
  | { type: 'team'; id: string }
  | { type: 'community_post'; id: string }
  | { type: 'community_comment'; id: string };

export const REPORT_DETAILS_MAX = 500;

export const REPORT_REASON_LABELS: Record<ReportReason, { ar: string; en: string }> = {
  harassment: { ar: 'إساءة أو مضايقة', en: 'Harassment or insults' },
  hate: { ar: 'كراهية أو عنصرية', en: 'Hate or racism' },
  sexual: { ar: 'محتوى جنسي', en: 'Sexual content' },
  spam: { ar: 'سبام أو نصب', en: 'Spam or scam' },
  cheating: { ar: 'غش أو هاك', en: 'Cheating or hacking' },
  impersonation: { ar: 'انتحال شخصية', en: 'Impersonation' },
  other: { ar: 'سبب تاني', en: 'Something else' },
};

export type ModerationErrorCode = 'offline' | 'signed_out' | 'not_found' | 'report_limit' | 'block_limit' | 'self' | 'unknown';

export const MODERATION_ERROR_LABELS: Record<ModerationErrorCode, { ar: string; en: string }> = {
  offline: { ar: 'مفيش إنترنت. جرّب تاني.', en: 'No connection. Try again.' },
  signed_out: { ar: 'سجّل دخول الأول.', en: 'Sign in first.' },
  not_found: { ar: 'المحتوى ده مبقاش موجود.', en: 'This content is no longer available.' },
  report_limit: { ar: 'وصلت لأقصى عدد بلاغات في اليوم. جرّب بكرة.', en: 'You reached the daily report limit. Try tomorrow.' },
  block_limit: { ar: 'وصلت لأقصى عدد حظر. فك الحظر عن حد الأول.', en: 'Your block list is full. Unblock someone first.' },
  self: { ar: 'مينفعش تعمل كده لحسابك.', en: 'You cannot do this to your own account.' },
  unknown: { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Something went wrong. Try again.' },
};

/** Database message -> code. Unrecognised messages stay "unknown", never shown raw. */
export function mapModerationError(message: string | null | undefined): ModerationErrorCode {
  const m = message ?? '';
  if (/sign in required|jwt/i.test(m)) return 'signed_out';
  if (/not found/i.test(m)) return 'not_found';
  if (/report limit/i.test(m)) return 'report_limit';
  if (/block limit/i.test(m)) return 'block_limit';
  if (/yourself/i.test(m)) return 'self';
  if (/fetch|network/i.test(m)) return 'offline';
  return 'unknown';
}

/** Arguments of `report_content`. */
export function reportParams(target: ReportTarget, reason: ReportReason, details: string) {
  return {
    p_type: target.type,
    p_target: target.type === 'player' ? String(target.playerNumber) : target.id,
    p_reason: reason,
    p_details: details.trim().slice(0, REPORT_DETAILS_MAX) || null,
  };
}

export interface BlockedPlayer {
  playerNumber: number;
  displayName: string;
}

export function parseBlockedPlayers(rows: unknown): BlockedPlayer[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((raw) => {
    const row = (raw ?? {}) as Record<string, unknown>;
    const playerNumber = Number(row.player_number);
    if (!Number.isSafeInteger(playerNumber) || playerNumber <= 0) return [];
    return [{ playerNumber, displayName: String(row.display_name ?? '').trim() || `#${playerNumber}` }];
  });
}
