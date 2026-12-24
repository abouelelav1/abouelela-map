/** Admin wording for the tournament history (migration 035). */
export interface TournamentEventRow {
  id: number;
  tournament_id: string;
  match_id: string | null;
  registration_id: string | null;
  kind: string;
  actor_id: string | null;
  actor_role: string;
  data: Record<string, unknown> | null;
  backfilled: boolean;
  created_at: string;
}

const KINDS: Record<string, { ar: string; en: string }> = {
  reported: { ar: 'سلّم النتيجة', en: 'Reported the result' },
  confirmed: { ar: 'أكّد النتيجة', en: 'Confirmed the result' },
  auto_confirmed: { ar: 'اتأكدت تلقائيًا', en: 'Accepted automatically' },
  disputed: { ar: 'اعترض على النتيجة', en: 'Disputed the result' },
  resolved: { ar: 'اعتمد النتيجة', en: 'Set the final result' },
  forfeited: { ar: 'اتحسبت بالغياب أو الانسحاب', en: 'Decided by forfeit' },
  completed: { ar: 'الماتش خلص', en: 'Match finished' },
  scheduled: { ar: 'غيّر المعاد', en: 'Changed the time' },
  needs_referee: { ar: 'الطرفين غابوا', en: 'Double no-show' },
  status_changed: { ar: 'غيّر حالة البطولة', en: 'Changed the tournament status' },
  registered: { ar: 'سجّل في البطولة', en: 'Joined the tournament' },
  withdrawn: { ar: 'انسحب', en: 'Withdrew' },
  disqualified: { ar: 'اتستبعد', en: 'Disqualified' },
};
const ROLES: Record<string, { ar: string; en: string }> = {
  side_a: { ar: 'الطرف A', en: 'Side A' },
  side_b: { ar: 'الطرف B', en: 'Side B' },
  player: { ar: 'لاعب', en: 'Player' },
  referee: { ar: 'أدمن / حكم', en: 'Admin / referee' },
  system: { ar: 'النظام', en: 'System' },
};

const pick = (m: { ar: string; en: string } | undefined, raw: string, isAr: boolean) => (m ? (isAr ? m.ar : m.en) : raw);
export const eventKindLabel = (kind: string, isAr: boolean): string => pick(KINDS[kind], kind, isAr);
export const eventRoleLabel = (role: string, isAr: boolean): string => pick(ROLES[role], role, isAr);

function scoreText(v: unknown): string | null {
  if (!v || typeof v !== 'object') return null;
  const { score_a: a, score_b: b } = v as Record<string, unknown>;
  return typeof a === 'number' && typeof b === 'number' ? `${a}-${b}` : null;
}

/** Score (with the overturned one), new time or status, then the referee's note. */
export function eventDetails(event: TournamentEventRow, formatDate: (iso: string) => string): string {
  const data = event.data ?? {};
  const parts: string[] = [];
  const score = scoreText(data);
  const before = scoreText(data.previous);
  if (score) parts.push(before && before !== score ? `${before} → ${score}` : score);
  if (event.kind === 'scheduled') parts.push(typeof data.to === 'string' ? formatDate(data.to) : '—');
  if (event.kind === 'status_changed') parts.push(`${String(data.from ?? '')} → ${String(data.to ?? '')}`);
  if (event.kind === 'forfeited' && typeof data.reason === 'string') parts.push(data.reason);
  if (typeof data.note === 'string' && data.note) parts.push(`"${data.note}"`);
  return parts.join(' · ');
}
