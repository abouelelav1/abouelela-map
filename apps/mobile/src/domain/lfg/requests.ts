import type { LfgPostItem, LfgRank } from './rules';
import { LFG_RANKS } from './rules';

/** Applying to a team's post, and inviting a player from his post (migration 057). */

export type LfgRequestStatus = 'pending' | 'accepted' | 'declined' | 'closed';

export interface LfgRequestItem {
  id: string;
  postId: string;
  /** Sent to me, so I answer it. */
  incoming: boolean;
  /** "Accepted" puts me in the team; otherwise it puts the other player in mine. */
  joinsMe: boolean;
  status: LfgRequestStatus;
  message: string | null;
  createdAt: string;
  /** An ended post must be renewed before its requests can be accepted. */
  postLive: boolean;
  teamId: string;
  teamName: string;
  teamTag: string;
  otherName: string;
  otherNumber: number | null;
  otherAvatar: string | null;
  /** Written by the player on his profile, not verified. */
  otherRank: LfgRank | null;
  /** From his verification; null when he has none now. */
  otherMatches: number | null;
  otherHeroes: string[];
  /** Only after "accepted". */
  gameId: string | null;
  serverId: string | null;
}

export type LfgRequestError =
  | 'offline'
  | 'signed_out'
  | 'suspended'
  | 'posting_muted'
  | 'posting_limit'
  | 'verification_required'
  | 'post_ended'
  | 'already_sent'
  | 'already_member'
  | 'team_full'
  | 'not_enough_matches'
  | 'captain_only'
  | 'answered'
  | 'post_limit_reached'
  | 'unknown';

export const REQUEST_MESSAGE_MAX = 200;
const HOUR = 3_600_000;
const RENEW_WINDOW = 7 * 24 * HOUR;

const ERRORS: readonly (readonly [string, LfgRequestError])[] = [
  ['network', 'offline'],
  ['fetch', 'offline'],
  ['sign in required', 'signed_out'],
  ['account suspended', 'suspended'],
  ['posting muted', 'posting_muted'],
  ['daily posting limit', 'posting_limit'],
  ['active seasonal verification required', 'verification_required'],
  ['lfg post not available', 'post_ended'],
  ['request already sent', 'already_sent'],
  ['already a member', 'already_member'],
  ['team is full', 'team_full'],
  ['not enough verified matches', 'not_enough_matches'],
  ['only the team captain', 'captain_only'],
  ['the captain has changed', 'captain_only'],
  ['request already answered', 'answered'],
  ['request not found', 'answered'],
  ['team not found', 'post_ended'],
  ['active lfg post limit', 'post_limit_reached'],
];

export function mapRequestError(message: string | null | undefined): LfgRequestError {
  const text = (message ?? '').toLowerCase();
  return ERRORS.find(([needle]) => text.includes(needle))?.[1] ?? 'unknown';
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const STATUSES: readonly string[] = ['pending', 'accepted', 'declined', 'closed'];

export function parseLfgRequests(rows: unknown): LfgRequestItem[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Record<string, unknown>[]).flatMap((r) => {
    const id = text(r.id);
    if (!id || !STATUSES.includes(String(r.status))) return [];
    const rank = text(r.other_rank);
    return [{
      id,
      postId: String(r.post_id ?? ''),
      incoming: r.incoming === true,
      joinsMe: r.joins_me === true,
      status: r.status as LfgRequestStatus,
      message: text(r.message),
      createdAt: String(r.created_at ?? ''),
      postLive: r.post_live === true,
      teamId: String(r.team_id ?? ''),
      teamName: text(r.team_name) ?? '',
      teamTag: text(r.team_tag) ?? '',
      otherName: text(r.other_name) ?? 'Player',
      otherNumber: r.other_number === null || r.other_number === undefined ? null : Number(r.other_number),
      otherAvatar: text(r.other_avatar),
      otherRank: rank && (LFG_RANKS as readonly string[]).includes(rank) ? (rank as LfgRank) : null,
      otherMatches: r.other_matches === null || r.other_matches === undefined ? null : Number(r.other_matches),
      otherHeroes: Array.isArray(r.other_heroes) ? r.other_heroes.map(String) : [],
      gameId: text(r.other_game_id),
      serverId: text(r.other_server_id),
    }];
  });
}

/** Requests that wait for my answer. */
export const waitingCount = (items: readonly LfgRequestItem[]): number => items.filter((r) => r.incoming && r.status === 'pending').length;

export type PostAction =
  | { kind: 'mine'; ended: boolean; waiting: number }
  | { kind: 'sent'; status: LfgRequestStatus }
  | { kind: 'apply' }
  | { kind: 'invite' }
  /** An invite needs a team of one's own. */
  | { kind: 'needs_team' };

/** What the button on a post does for this player. */
export function postAction(post: LfgPostItem, me: string | null, requests: readonly LfgRequestItem[], captainOfTeams: number, now = Date.now()): PostAction {
  const own = requests.filter((r) => r.postId === post.id);
  if (post.userId === me) return { kind: 'mine', ended: isEnded(post, now), waiting: waitingCount(own) };
  const sent = own.find((r) => !r.incoming);
  if (sent) return { kind: 'sent', status: sent.status };
  if (post.kind === 'team_looking_for_player') return { kind: 'apply' };
  return captainOfTeams > 0 ? { kind: 'invite' } : { kind: 'needs_team' };
}

export const isEnded = (post: Pick<LfgPostItem, 'expiresAt'>, now = Date.now()): boolean => !(Date.parse(post.expiresAt) > now);

/** An ended post stays with its owner for a week, so he can renew it. */
export const renewableSince = (now = Date.now()): string => new Date(now - RENEW_WINDOW).toISOString();

/** Whole hours left, at least 1 while the post is live, 0 after. */
export function hoursLeft(expiresAt: string, now = Date.now()): number {
  const left = Date.parse(expiresAt) - now;
  return left > 0 ? Math.max(1, Math.round(left / HOUR)) : 0;
}

export function timeLeftLabel(expiresAt: string, isAr: boolean, now = Date.now()): string {
  const h = hoursLeft(expiresAt, now);
  if (h === 0) return isAr ? 'الإعلان خلص' : 'Ended';
  if (!isAr) return `${h}h left`;
  if (h === 1) return 'فاضل ساعة';
  if (h === 2) return 'فاضل ساعتين';
  return `فاضل ${h} ${h <= 10 ? 'ساعات' : 'ساعة'}`;
}
