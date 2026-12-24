export type TournamentStatus = 'draft' | 'registration' | 'in_progress' | 'completed' | 'cancelled';
export type MatchStatus = 'pending' | 'ready' | 'awaiting_confirmation' | 'disputed' | 'completed';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface TournamentSummary {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText | null;
  rules: LocalizedText | null;
  prizePool: LocalizedText | null;
  teamSize: 1 | 5;
  maxParticipants: number;
  registeredCount: number;
  bestOf: 1 | 3 | 5 | 7;
  entryFeeEgp: number;
  registrationOpensAt: string;
  registrationClosesAt: string;
  startsAt: string;
  status: TournamentStatus;
  winnerRegistrationId: string | null;
  /** 'groups_playoffs' = round-robin groups then a playoff bracket. */
  format?: 'single_elimination' | 'groups_playoffs';
  groupCount?: number;
  advancePerGroup?: number;
  sponsor?: TournamentSponsor | null;
  rewardsPaidAt?: string | null;
}

export interface TournamentSponsor {
  name: string;
  logoUrl: string | null;
  url: string | null;
}

/** Coins / XP for each player who finishes in this place (3 = lost a semi-final). */
export interface TournamentReward {
  place: 1 | 2 | 3;
  coins: number;
  xp: number;
}

export interface TournamentParticipant {
  registrationId: string;
  userId: string;
  teamId: string | null;
  label: string;
  status: 'pending_payment' | 'registered' | 'withdrawn' | 'disqualified';
  seed: number | null;
  groupLabel?: string | null;
  substitutesCount?: number;
}

export interface TournamentMatchItem {
  id: string;
  tournamentId: string;
  round: number;
  position: number;
  participantA: string | null;
  participantB: string | null;
  winnerId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  status: MatchStatus;
  isBye: boolean;
  scheduledAt: string | null;
  reportedByRegistration: string | null;
  evidencePath: string | null;
  stage?: 'group' | 'playoff';
  groupLabel?: string | null;
}

export interface UserTeamOption {
  id: string;
  name: string;
  tag: string;
}

export interface TournamentDetail {
  tournament: TournamentSummary;
  participants: TournamentParticipant[];
  matches: TournamentMatchItem[];
  myRegistration: TournamentParticipant | null;
  myCaptainedTeams: UserTeamOption[];
  rewards: TournamentReward[];
}

export type TournamentActionError =
  | 'offline'
  | 'signed_out'
  | 'verification_required'
  | 'registration_closed'
  | 'tournament_full'
  | 'already_registered'
  | 'team_incomplete'
  | 'roster_unverified'
  | 'upload_failed'
  | 'invalid_score'
  | 'not_allowed'
  | 'unknown';

export const BEST_OF_OPTIONS = [1, 3, 5, 7] as const;
export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const MIN_DISPUTE_REASON = 10;
export const MAX_DISPUTE_REASON = 500;

export function requiredWinsForBestOf(bestOf: number): number {
  return Math.floor((bestOf + 1) / 2);
}

export function validateBestOfScore(
  bestOf: number,
  winnerSide: 'a' | 'b',
  scoreA: number,
  scoreB: number,
): boolean {
  if (!(BEST_OF_OPTIONS as readonly number[]).includes(bestOf)) return false;
  if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB)) return false;
  const wins = requiredWinsForBestOf(bestOf);
  if (winnerSide === 'a') {
    return scoreA === wins && scoreB >= 0 && scoreB <= wins - 1;
  }
  return scoreB === wins && scoreA >= 0 && scoreA <= wins - 1;
}

/**
 * Scores after the captain switches the winning side: the winner gets the required wins, and a
 * loser score that is no longer possible drops to 0 (otherwise a 2–0 flipped to the other side
 * becomes 2–2 and is refused).
 */
export function scoresForWinner(bestOf: number, winnerSide: 'a' | 'b', scoreA: number, scoreB: number): { a: number; b: number } {
  const wins = requiredWinsForBestOf(bestOf);
  const loser = (n: number) => (Number.isInteger(n) && n >= 0 && n < wins ? n : 0);
  return winnerSide === 'a' ? { a: wins, b: loser(scoreB) } : { a: loser(scoreA), b: wins };
}

const TOURNAMENT_STATUS_LABELS: Record<TournamentStatus, LocalizedText> = {
  draft: { ar: 'مسودة', en: 'Draft' },
  registration: { ar: 'التسجيل مفتوح', en: 'Registration open' },
  in_progress: { ar: 'جارية الآن', en: 'Live' },
  completed: { ar: 'مكتملة', en: 'Completed' },
  cancelled: { ar: 'ملغاة', en: 'Cancelled' },
};

const MATCH_STATUS_LABELS: Record<MatchStatus, LocalizedText> = {
  pending: { ar: 'مستنية الطرفين', en: 'Waiting for players' },
  ready: { ar: 'جاهزة للعب', en: 'Ready' },
  awaiting_confirmation: { ar: 'مستنية التأكيد', en: 'Awaiting confirmation' },
  disputed: { ar: 'عليها اعتراض', en: 'Disputed' },
  completed: { ar: 'مكتملة', en: 'Completed' },
};

/** Player-facing status text; an unknown value from a newer server is shown as sent. */
export function tournamentStatusLabel(status: TournamentStatus, isAr: boolean): string {
  const label = TOURNAMENT_STATUS_LABELS[status];
  return label ? (isAr ? label.ar : label.en) : status;
}

export function matchStatusLabel(status: MatchStatus, isAr: boolean): string {
  const label = MATCH_STATUS_LABELS[status];
  return label ? (isAr ? label.ar : label.en) : status;
}

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Strictly matches migration 010 regex: ^<uid>/[A-Za-z0-9._-]+$ */
export function matchEvidencePath(
  userId: string,
  mimeType: string | null | undefined,
  now = new Date(),
  nonce = Math.random().toString(36).slice(2, 10),
): string {
  const ext = MIME_EXT[(mimeType ?? '').toLowerCase()] ?? 'jpg';
  const stamp = now.toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z';
  const cleanNonce = nonce.replace(/[^A-Za-z0-9]/g, '') || 'shot';
  return `${userId}/${stamp}-${cleanNonce}.${ext}`;
}

export function mapTournamentError(error: { message?: string | null } | null | undefined): TournamentActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('roster player(s) need an active seasonal verification')) return 'roster_unverified';
  if (msg.includes('active seasonal verification required')) return 'verification_required';
  if (msg.includes('registration is closed')) return 'registration_closed';
  if (msg.includes('tournament is full')) return 'tournament_full';
  if (msg.includes('already registered')) return 'already_registered';
  if (msg.includes('team needs')) return 'team_incomplete';
  if (msg.includes('best-of-')) return 'invalid_score';
  if (msg.includes('only a participating captain') || msg.includes('only the opposing captain') || msg.includes('only a team captain')) {
    return 'not_allowed';
  }
  return 'unknown';
}

export interface BracketRoundGroup {
  round: number;
  matches: TournamentMatchItem[];
}

export function groupMatchesByRound(matches: readonly TournamentMatchItem[]): BracketRoundGroup[] {
  const map = new Map<number, TournamentMatchItem[]>();
  for (const m of matches) {
    const list = map.get(m.round) ?? [];
    list.push(m);
    map.set(m.round, list);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([round, list]) => ({
      round,
      matches: [...list].sort((x, y) => x.position - y.position),
    }));
}

export function roundLabel(round: number, totalRounds: number, isAr: boolean): string {
  if (totalRounds >= 1 && round === totalRounds) return isAr ? 'النهائي' : 'Grand Final';
  if (totalRounds >= 2 && round === totalRounds - 1) return isAr ? 'نصف النهائي' : 'Semi-Finals';
  if (totalRounds >= 3 && round === totalRounds - 2) return isAr ? 'ربع النهائي' : 'Quarter-Finals';
  return isAr ? `الجولة ${round}` : `Round ${round}`;
}

export function getCaptainSide(
  match: Pick<TournamentMatchItem, 'participantA' | 'participantB'>,
  myRegistrationId: string | null,
): 'a' | 'b' | null {
  if (!myRegistrationId) return null;
  if (match.participantA === myRegistrationId) return 'a';
  if (match.participantB === myRegistrationId) return 'b';
  return null;
}

/**
 * The one tournament to feature on Home: open registration with free seats first (closing soonest),
 * then a live one, then the next upcoming start. Null when nothing is worth showing.
 */
export function pickFeaturedTournament(list: readonly TournamentSummary[], nowMs: number): TournamentSummary | null {
  const time = (iso: string) => {
    const t = Date.parse(iso);
    return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY;
  };
  const open = list
    .filter(
      (t) =>
        t.status === 'registration' &&
        t.registeredCount < t.maxParticipants &&
        time(t.registrationClosesAt) > nowMs &&
        (Number.isFinite(time(t.registrationOpensAt)) ? time(t.registrationOpensAt) <= nowMs : true),
    )
    .sort((a, b) => time(a.registrationClosesAt) - time(b.registrationClosesAt));
  if (open[0]) return open[0];
  const live = list.filter((t) => t.status === 'in_progress').sort((a, b) => time(a.startsAt) - time(b.startsAt));
  if (live[0]) return live[0];
  const upcoming = list
    .filter((t) => t.status === 'registration' && time(t.startsAt) > nowMs)
    .sort((a, b) => time(a.startsAt) - time(b.startsAt));
  return upcoming[0] ?? null;
}

/** Seats left, never negative. */
export const seatsLeft = (t: Pick<TournamentSummary, 'maxParticipants' | 'registeredCount'>) =>
  Math.max(0, t.maxParticipants - t.registeredCount);

// ---------------------------------------------------------------------------------------
// 3.1 — list filters, detail tabs and schedule
// ---------------------------------------------------------------------------------------

export type FormatFilter = 'all' | '1' | '5';
export type StatusFilter = 'all' | 'open' | 'live' | 'upcoming' | 'finished';
export interface TournamentFilters {
  format: FormatFilter;
  status: StatusFilter;
  /** Only tournaments that still have free seats (registration open). */
  seatsOnly: boolean;
}
export const DEFAULT_TOURNAMENT_FILTERS: TournamentFilters = { format: 'all', status: 'all', seatsOnly: false };

/** Registration is open, not yet closed and the bracket is not full. */
export function isRegistrationOpen(t: TournamentSummary, nowMs: number): boolean {
  if (t.status !== 'registration') return false;
  const opens = Date.parse(t.registrationOpensAt);
  const closes = Date.parse(t.registrationClosesAt);
  if (Number.isFinite(opens) && nowMs < opens) return false;
  if (Number.isFinite(closes) && nowMs > closes) return false;
  return seatsLeft(t) > 0;
}

/** Shown on cards when a registration-stage tournament has no seats left. */
export const isFull = (t: TournamentSummary) => t.status === 'registration' && seatsLeft(t) === 0;

export function filterTournaments(list: readonly TournamentSummary[], f: TournamentFilters, nowMs: number): TournamentSummary[] {
  return list.filter((t) => {
    if (f.format !== 'all' && String(t.teamSize) !== f.format) return false;
    if (f.seatsOnly && !isRegistrationOpen(t, nowMs)) return false;
    switch (f.status) {
      case 'open':
        return isRegistrationOpen(t, nowMs);
      case 'live':
        return t.status === 'in_progress';
      case 'upcoming': {
        const opens = Date.parse(t.registrationOpensAt);
        return t.status === 'registration' && Number.isFinite(opens) && nowMs < opens;
      }
      case 'finished':
        return t.status === 'completed' || t.status === 'cancelled';
      default:
        return true;
    }
  });
}

export const DETAIL_TABS = ['overview', 'bracket', 'schedule', 'players'] as const;
export type DetailTab = (typeof DETAIL_TABS)[number];

export interface TimelineStep {
  key: 'opens' | 'closes' | 'starts';
  at: string;
  done: boolean;
}

export function tournamentTimeline(t: Pick<TournamentSummary, 'registrationOpensAt' | 'registrationClosesAt' | 'startsAt'>, nowMs: number): TimelineStep[] {
  const step = (key: TimelineStep['key'], at: string): TimelineStep => ({ key, at, done: Number.isFinite(Date.parse(at)) && Date.parse(at) <= nowMs });
  return [step('opens', t.registrationOpensAt), step('closes', t.registrationClosesAt), step('starts', t.startsAt)];
}

/** Real (non-bye) matches in play order: scheduled ones by time, then by round / position. */
export function scheduleMatches(matches: readonly TournamentMatchItem[]): TournamentMatchItem[] {
  const time = (m: TournamentMatchItem) => (m.scheduledAt && Number.isFinite(Date.parse(m.scheduledAt)) ? Date.parse(m.scheduledAt) : Number.POSITIVE_INFINITY);
  return matches
    .filter((m) => !m.isBye)
    .slice()
    .sort((a, b) => time(a) - time(b) || a.round - b.round || a.position - b.position);
}

/** Home carousel: running first, then open registration (closing soonest), then upcoming; max 4. */
export function homeShowcaseTournaments(list: readonly TournamentSummary[], nowMs: number, max = 4): TournamentSummary[] {
  const t = (iso: string) => {
    const v = Date.parse(iso);
    return Number.isFinite(v) ? v : Number.POSITIVE_INFINITY;
  };
  const live = list.filter((x) => x.status === 'in_progress').sort((a, b) => t(a.startsAt) - t(b.startsAt));
  const open = list.filter((x) => x.status === 'registration' && t(x.registrationClosesAt) > nowMs).sort((a, b) => t(a.registrationClosesAt) - t(b.registrationClosesAt));
  return [...live, ...open].slice(0, max);
}

/** "2d 04:10:05" / "04:10:05" until `targetMs`; "00:00:00" once passed. */
export function countdownText(targetMs: number, nowMs: number): string {
  const s = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return d > 0 ? `${d}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

export interface GroupStandingRow {
  groupLabel: string;
  registrationId: string;
  label: string;
  played: number;
  wins: number;
  losses: number;
  points: number;
  gameDiff: number;
  rank: number;
}

export const isGroupsFormat = (t: Pick<TournamentSummary, 'format'>) => t.format === 'groups_playoffs';

export function parseStandings(raw: unknown): GroupStandingRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => {
    const o = (r ?? {}) as Record<string, unknown>;
    return {
      groupLabel: String(o.group_label ?? 'A'),
      registrationId: String(o.registration_id ?? ''),
      label: String(o.label ?? ''),
      played: Number(o.played ?? 0),
      wins: Number(o.wins ?? 0),
      losses: Number(o.losses ?? 0),
      points: Number(o.points ?? 0),
      gameDiff: Number(o.game_diff ?? 0),
      rank: Number(o.rank ?? 0),
    };
  });
}

/** Standings split per group, each sorted by rank. */
export function standingsByGroup(rows: readonly GroupStandingRow[]): { group: string; rows: GroupStandingRow[] }[] {
  const map = new Map<string, GroupStandingRow[]>();
  for (const r of rows) map.set(r.groupLabel, [...(map.get(r.groupLabel) ?? []), r]);
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([group, list]) => ({ group, rows: [...list].sort((a, b) => a.rank - b.rank) }));
}

export const playoffMatches = (matches: readonly TournamentMatchItem[]) => matches.filter((m) => m.stage !== 'group');
export const groupStageMatches = (matches: readonly TournamentMatchItem[]) => matches.filter((m) => m.stage === 'group');

/** Matches scheduled on the same local day as `nowMs`, live/next first. */
export function todaysMatches(matches: readonly TournamentMatchItem[], nowMs: number): TournamentMatchItem[] {
  const d = new Date(nowMs);
  const same = (iso: string) => {
    const x = new Date(iso);
    return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
  };
  return matches
    .filter((m) => m.scheduledAt && same(m.scheduledAt) && !m.isBye)
    .sort((a, b) => Date.parse(a.scheduledAt!) - Date.parse(b.scheduledAt!));
}
