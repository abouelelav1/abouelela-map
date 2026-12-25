/**
 * Player verification review (admin): once per account, three screenshots (migration 055). The database is the authority:
 * approve_player_verification / reject_player_verification (migration 011) check is_admin(),
 * only act on pending requests and refuse an MLBB account already verified elsewhere.
 */
export const VERIFICATION_TABS = ['pending', 'approved', 'rejected', 'expired'] as const;
export type VerificationTab = (typeof VERIFICATION_TABS)[number];

export const VERIFICATION_PAGE_SIZE = 20;
export const REJECT_REASON = { min: 5, max: 300 } as const;
export const NOTES_MAX = 300;

export interface VerificationFilters {
  tab: VerificationTab;
  page: number;
  q: string;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? '';

export function parseVerificationFilters(params: Record<string, string | string[] | undefined>): VerificationFilters {
  const tab = one(params.tab);
  const page = Number.parseInt(one(params.page), 10);
  return {
    tab: (VERIFICATION_TABS as readonly string[]).includes(tab) ? (tab as VerificationTab) : 'pending',
    page: Number.isFinite(page) && page > 0 && page <= 1000 ? page : 1,
    // Player or server id search: digits only (keeps the PostgREST filter safe).
    q: one(params.q).replace(/[^0-9]/g, '').slice(0, 20),
  };
}

export interface VerificationRow {
  id: string;
  user_id: string;
  mlbb_player_id: string;
  mlbb_server_id: string;
  total_matches: number;
  preferred_roles: string[] | null;
  favorite_hero_ids: string[] | null;
  screenshot_url: string;
  screenshot_rank_url?: string | null;
  screenshot_heroes_url?: string | null;
  season_label: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  reviewer_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  verified_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export type ShotKind = 'profile' | 'rank' | 'heroes';
export interface VerificationItem {
  id: string;
  userId: string;
  playerId: string;
  serverId: string;
  totalMatches: number;
  roles: string[];
  heroIds: string[];
  screenshotPath: string;
  /** All pictures of the request; null = this app version did not ask for it. */
  shots: { kind: ShotKind; path: string | null }[];
  status: VerificationRow['status'];
  /** Approved rows past expires_at count as expired even before the expiry job runs. */
  effectiveStatus: VerificationRow['status'];
  reviewerNotes: string | null;
  reviewedAt: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  createdAt: string;
}

const DAY = 86_400_000;
const FOR_GOOD = Date.UTC(2090, 0, 1);

export function toVerificationItem(row: VerificationRow, now = Date.now()): VerificationItem {
  const expiresMs = row.expires_at ? Date.parse(row.expires_at) : null;
  const expiredByTime = row.status === 'approved' && expiresMs !== null && expiresMs <= now;
  return {
    id: row.id,
    userId: row.user_id,
    playerId: row.mlbb_player_id,
    serverId: row.mlbb_server_id,
    totalMatches: row.total_matches,
    roles: row.preferred_roles ?? [],
    heroIds: row.favorite_hero_ids ?? [],
    screenshotPath: row.screenshot_url,
    shots: [
      { kind: 'profile', path: row.screenshot_url },
      { kind: 'rank', path: row.screenshot_rank_url ?? null },
      { kind: 'heroes', path: row.screenshot_heroes_url ?? null },
    ],
    status: row.status,
    effectiveStatus: expiredByTime ? 'expired' : row.status,
    reviewerNotes: row.reviewer_notes,
    reviewedAt: row.reviewed_at,
    expiresAt: row.expires_at,
    // Null for an account verified for good (2099).
    daysLeft: row.status === 'approved' && expiresMs !== null && !expiredByTime && expiresMs < FOR_GOOD ? Math.ceil((expiresMs - now) / DAY) : null,
    createdAt: row.created_at,
  };
}

/** Legacy rows (before migration 011) may hold an https URL instead of a bucket path. */
export function isStoragePath(value: string, userId: string): boolean {
  return value.startsWith(`${userId}/`) && /^[0-9a-f-]+\/[A-Za-z0-9._-]+$/i.test(value);
}

export type ReasonError = 'reason_required' | 'reason_too_short' | 'reason_too_long';

export function validateRejectReason(raw: string): { ok: true; reason: string } | { ok: false; error: ReasonError } {
  const reason = raw.trim();
  if (!reason) return { ok: false, error: 'reason_required' };
  if (reason.length < REJECT_REASON.min) return { ok: false, error: 'reason_too_short' };
  if (reason.length > REJECT_REASON.max) return { ok: false, error: 'reason_too_long' };
  return { ok: true, reason };
}

export const accountKey = (playerId: string, serverId: string) => `${playerId}:${serverId}`;

/**
 * Pending requests whose MLBB account is already actively verified by another profile.
 * Approving them would fail in the database; the page warns before the click.
 */
export function findAccountClashes(pending: readonly VerificationItem[], activeElsewhere: readonly VerificationItem[]): Set<string> {
  const owners = new Map<string, Set<string>>();
  for (const v of activeElsewhere) {
    if (v.effectiveStatus !== 'approved') continue;
    const key = accountKey(v.playerId, v.serverId);
    owners.set(key, (owners.get(key) ?? new Set()).add(v.userId));
  }
  const clashes = new Set<string>();
  for (const p of pending) {
    const users = owners.get(accountKey(p.playerId, p.serverId));
    if (users && [...users].some((u) => u !== p.userId)) clashes.add(p.id);
  }
  return clashes;
}
