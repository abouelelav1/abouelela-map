/**
 * Match operations (ROADMAP 3.2): check-in window, no-show grace, reschedule proposals and
 * running-tournament withdrawal. The database is the authority; these helpers only decide what
 * the app shows and which actions it offers.
 */

export const CHECKIN_OPENS_BEFORE_MIN = 30;
export const RESCHEDULE_MIN_AHEAD_MS = 60 * 60 * 1000;
export const RESCHEDULE_MAX_AHEAD_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_RESCHEDULE_NOTE = 200;

export type MatchOpsError =
  | 'offline'
  | 'checkin_closed'
  | 'bad_time'
  | 'already_pending'
  | 'not_reschedulable'
  | 'not_pending'
  | 'not_running'
  | 'not_allowed'
  | 'unknown';

export interface PendingReschedule {
  id: string;
  proposedAt: string;
  note: string | null;
  mine: boolean;
}

export interface MyMatch {
  id: string;
  round: number;
  status: string;
  side: 'a' | 'b';
  opponentRegistrationId: string | null;
  scheduledAt: string | null;
  checkedInMe: boolean;
  checkedInOpponent: boolean;
  checkinOpensAt: string | null;
  checkinClosesAt: string | null;
  needsReferee: boolean;
  reschedule: PendingReschedule | null;
}

export interface MyMatchState {
  registrationStatus: string;
  tournamentStatus: string;
  canWithdraw: boolean;
  match: MyMatch | null;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

export function parseMyMatchState(raw: unknown): MyMatchState | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const m = o.match && typeof o.match === 'object' ? (o.match as Record<string, unknown>) : null;
  const r = m?.reschedule && typeof m.reschedule === 'object' ? (m.reschedule as Record<string, unknown>) : null;
  return {
    registrationStatus: str(o.registration_status) ?? 'registered',
    tournamentStatus: str(o.tournament_status) ?? 'registration',
    canWithdraw: o.can_withdraw === true,
    match:
      m && str(m.id)
        ? {
            id: m.id as string,
            round: typeof m.round === 'number' ? m.round : 1,
            status: str(m.status) ?? 'pending',
            side: m.side === 'b' ? 'b' : 'a',
            opponentRegistrationId: str(m.opponent_registration_id),
            scheduledAt: str(m.scheduled_at),
            checkedInMe: m.checked_in_me === true,
            checkedInOpponent: m.checked_in_opponent === true,
            checkinOpensAt: str(m.checkin_opens_at),
            checkinClosesAt: str(m.checkin_closes_at),
            needsReferee: m.needs_referee === true,
            reschedule:
              r && str(r.id) && str(r.proposed_at)
                ? { id: r.id as string, proposedAt: r.proposed_at as string, note: str(r.note), mine: r.mine === true }
                : null,
          }
        : null,
  };
}

export type CheckInPhase = 'unscheduled' | 'not_open' | 'open' | 'checked_in' | 'closed';

export function checkInPhase(match: MyMatch, now: Date = new Date()): CheckInPhase {
  if (match.status !== 'ready' || !match.scheduledAt || !match.checkinOpensAt || !match.checkinClosesAt) {
    return match.scheduledAt ? 'closed' : 'unscheduled';
  }
  if (match.checkedInMe) return 'checked_in';
  const t = now.getTime();
  if (t < Date.parse(match.checkinOpensAt)) return 'not_open';
  if (t > Date.parse(match.checkinClosesAt)) return 'closed';
  return 'open';
}

export function canRequestReschedule(match: MyMatch): boolean {
  return (match.status === 'pending' || match.status === 'ready') && match.opponentRegistrationId !== null && match.reschedule === null;
}

export function isValidRescheduleTime(proposed: Date, now: Date = new Date()): boolean {
  const diff = proposed.getTime() - now.getTime();
  return Number.isFinite(diff) && diff >= RESCHEDULE_MIN_AHEAD_MS && diff <= RESCHEDULE_MAX_AHEAD_MS;
}

export interface RescheduleOption {
  key: string;
  at: Date;
}

/** Quick picks: in 2 hours, tonight 21:00, tomorrow 21:00, in 2 days 21:00 — only the valid ones. */
export function rescheduleOptions(now: Date = new Date()): RescheduleOption[] {
  const at21 = (daysAhead: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysAhead);
    d.setHours(21, 0, 0, 0);
    return d;
  };
  const candidates: RescheduleOption[] = [
    { key: 'in_2h', at: new Date(Math.ceil((now.getTime() + 2 * 3600_000) / 900_000) * 900_000) },
    { key: 'tonight', at: at21(0) },
    { key: 'tomorrow', at: at21(1) },
    { key: 'in_2_days', at: at21(2) },
  ];
  return candidates.filter((c) => isValidRescheduleTime(c.at, now));
}

export function mapMatchOpsError(error: { message?: string | null; hint?: string | null } | null | undefined): MatchOpsError {
  const hint = error?.hint ?? '';
  const known: MatchOpsError[] = ['checkin_closed', 'bad_time', 'already_pending', 'not_reschedulable', 'not_pending', 'not_running'];
  if ((known as string[]).includes(hint)) return hint as MatchOpsError;
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch')) return 'offline';
  if (msg.includes('check-in is not open')) return 'checkin_closed';
  if (msg.includes('already pending')) return 'already_pending';
  if (msg.includes('only') || msg.includes('not allowed')) return 'not_allowed';
  return 'unknown';
}
