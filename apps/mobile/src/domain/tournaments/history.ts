/** Tournament and match history (migration 035): parsing and player-facing wording. */
import { tournamentStatusLabel, type TournamentStatus } from './rules';

export const HISTORY_KINDS = [
  'reported', 'confirmed', 'auto_confirmed', 'disputed', 'resolved', 'forfeited', 'completed',
  'scheduled', 'needs_referee', 'status_changed', 'registered', 'withdrawn', 'disqualified',
] as const;
export type HistoryKind = (typeof HISTORY_KINDS)[number];
export type HistoryActor = 'side_a' | 'side_b' | 'player' | 'referee' | 'system';
const ACTORS: readonly HistoryActor[] = ['side_a', 'side_b', 'player', 'referee', 'system'];

export interface HistoryScore {
  a: number;
  b: number;
}

export interface HistoryEvent {
  id: number;
  matchId: string | null;
  registrationId: string | null;
  kind: HistoryKind;
  actor: HistoryActor;
  score: HistoryScore | null;
  previousScore: HistoryScore | null;
  forfeitReason: string | null;
  scheduledTo: string | null;
  statusTo: TournamentStatus | null;
  /** Only sent to the two captains, the tournament's referees and admins. */
  note: string | null;
  disputeReason: string | null;
  evidencePath: string | null;
  /** Rebuilt for an old match: earlier steps are unknown. */
  backfilled: boolean;
  at: string;
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

function score(v: unknown): HistoryScore | null {
  if (!v || typeof v !== 'object') return null;
  const { score_a: a, score_b: b } = v as Record<string, unknown>;
  return typeof a === 'number' && typeof b === 'number' ? { a, b } : null;
}

/** Drops rows this version of the app does not understand instead of showing them wrongly. */
export function parseHistory(rows: unknown): HistoryEvent[] {
  if (!Array.isArray(rows)) return [];
  const out: HistoryEvent[] = [];
  for (const row of rows as Record<string, unknown>[]) {
    const kind = row?.kind as HistoryKind;
    const at = text(row?.created_at);
    if (!HISTORY_KINDS.includes(kind) || !at || Number.isNaN(Date.parse(at))) continue;
    const data = (row.data && typeof row.data === 'object' ? row.data : {}) as Record<string, unknown>;
    out.push({
      id: Number(row.id),
      matchId: text(row.match_id),
      registrationId: text(row.registration_id),
      kind,
      actor: ACTORS.includes(row.actor_role as HistoryActor) ? (row.actor_role as HistoryActor) : 'system',
      score: score(data),
      previousScore: score(data.previous),
      forfeitReason: text(data.reason),
      scheduledTo: text(data.to),
      statusTo: kind === 'status_changed' ? (text(data.to) as TournamentStatus | null) : null,
      note: text(data.note),
      disputeReason: text(row.reason),
      evidencePath: text(data.evidence_path),
      backfilled: row.backfilled === true,
      at,
    });
  }
  return out;
}

/** Who did it. The two sides are shown by name; unknown names fall back to "side A / B". */
export function historyActorLabel(event: HistoryEvent, names: { a?: string | null; b?: string | null; player?: string | null }, isAr: boolean): string {
  switch (event.actor) {
    case 'side_a':
      return names.a ?? (isAr ? 'الطرف A' : 'Side A');
    case 'side_b':
      return names.b ?? (isAr ? 'الطرف B' : 'Side B');
    case 'player':
      return names.player ?? (isAr ? 'لاعب' : 'Player');
    case 'referee':
      return isAr ? 'التحكيم' : 'Referees';
    default:
      return isAr ? 'النظام' : 'System';
  }
}

const FORFEIT: Record<string, { ar: string; en: string }> = {
  no_show: { ar: 'غياب', en: 'no-show' },
  withdrawn: { ar: 'انسحاب', en: 'withdrawal' },
  referee: { ar: 'قرار تحكيمي', en: 'referee decision' },
};

/** One line describing the event. Scores read A–B, wrapped left-to-right so Arabic does not flip them. */
export function historyLine(event: HistoryEvent, isAr: boolean, formatDate: (iso: string) => string): string {
  const s = (v: HistoryScore | null) => (v ? ` \u2066${v.a}–${v.b}\u2069` : '');
  switch (event.kind) {
    case 'reported':
      return isAr ? `سلّم النتيجة${s(event.score)}` : `Reported the result${s(event.score)}`;
    case 'confirmed':
      return isAr ? `أكّد النتيجة${s(event.score)}` : `Confirmed the result${s(event.score)}`;
    case 'auto_confirmed':
      return isAr ? `النتيجة اتأكدت تلقائيًا${s(event.score)}` : `Result accepted automatically${s(event.score)}`;
    case 'disputed':
      return isAr ? 'اعترض على النتيجة' : 'Disputed the result';
    case 'resolved': {
      const changed = event.previousScore && event.score && (event.previousScore.a !== event.score.a || event.previousScore.b !== event.score.b);
      if (changed) return isAr ? `غيّر النتيجة من${s(event.previousScore)} لـ${s(event.score)}` : `Changed the result from${s(event.previousScore)} to${s(event.score)}`;
      return isAr ? `اعتمد النتيجة${s(event.score)}` : `Set the final result${s(event.score)}`;
    }
    case 'forfeited': {
      const why = event.forfeitReason ? FORFEIT[event.forfeitReason] : undefined;
      const tail = why ? ` (${isAr ? why.ar : why.en})` : '';
      return isAr ? `الماتش اتحسب بالغياب أو الانسحاب${s(event.score)}${tail}` : `Decided by forfeit${s(event.score)}${tail}`;
    }
    case 'completed':
      return isAr ? `الماتش خلص${s(event.score)}` : `Match finished${s(event.score)}`;
    case 'scheduled':
      if (!event.scheduledTo) return isAr ? 'المعاد اتشال' : 'Time removed';
      return isAr ? `المعاد اتحدد: ${formatDate(event.scheduledTo)}` : `Time set: ${formatDate(event.scheduledTo)}`;
    case 'needs_referee':
      return isAr ? 'الطرفين غابوا، ومستني التحكيم' : 'Neither side checked in; waiting for a referee';
    case 'status_changed':
      return event.statusTo
        ? `${isAr ? 'حالة البطولة' : 'Tournament status'}: ${tournamentStatusLabel(event.statusTo, isAr)}`
        : isAr ? 'حالة البطولة اتغيرت' : 'Tournament status changed';
    case 'registered':
      return isAr ? 'سجّل في البطولة' : 'Joined the tournament';
    case 'withdrawn':
      return isAr ? 'انسحب من البطولة' : 'Withdrew from the tournament';
    case 'disqualified':
      return isAr ? 'تم استبعاده' : 'Was disqualified';
  }
}
