export const REPORT_FILTERS = ['open', 'actioned', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_FILTERS)[number];

export const parseReportStatus = (raw: string | undefined): ReportStatus =>
  (REPORT_FILTERS as readonly (string | undefined)[]).includes(raw) ? (raw as ReportStatus) : 'open';

export const DECISIONS = ['remove', 'action', 'dismiss'] as const;
export type Decision = (typeof DECISIONS)[number];

export type DecisionError = 'bad_decision' | 'bad_note';
export type DecisionInput = { status: 'actioned' | 'dismissed'; remove: boolean; note: string };

/** The note is required: it goes to the audit log and is what an appeal is checked against. */
export function parseDecision(decision: string, note: string): { ok: true; data: DecisionInput } | { ok: false; error: DecisionError } {
  if (!(DECISIONS as readonly string[]).includes(decision)) return { ok: false, error: 'bad_decision' };
  const text = note.trim();
  if (text.length < 3 || text.length > 200) return { ok: false, error: 'bad_note' };
  return { ok: true, data: { status: decision === 'dismiss' ? 'dismissed' : 'actioned', remove: decision === 'remove', note: text } };
}

export interface ReportRow {
  id: string;
  reported_user_id: string;
  target_type: 'player' | 'lfg_post' | 'team' | 'community_post' | 'community_comment';
  target_id: string;
  reason: string;
  details: string | null;
  snapshot: Record<string, unknown>;
  status: ReportStatus;
  resolution_note: string | null;
  created_at: string;
}

export interface ReportGroup {
  key: string;
  first: ReportRow;
  reports: ReportRow[];
}

/** Reports about the same thing are decided together; the most reported comes first. */
export function groupReports(rows: readonly ReportRow[]): ReportGroup[] {
  const groups = new Map<string, ReportGroup>();
  for (const row of rows) {
    // Decided reports keep one entry per decision, since the same target can be reported again later.
    const key = `${row.target_type}:${row.target_id}:${row.status === 'open' ? '' : row.resolution_note}`;
    const group = groups.get(key);
    if (group) group.reports.push(row);
    else groups.set(key, { key, first: row, reports: [row] });
  }
  return [...groups.values()].sort((x, y) => y.reports.length - x.reports.length);
}

/** The text that was reported, as it was at the time. */
export function snapshotText(snapshot: Record<string, unknown>): string[] {
  return ['name', 'tag', 'bio', 'description', 'note'].flatMap((k) => {
    const v = snapshot[k];
    return typeof v === 'string' && v.trim() ? [v.trim()] : [];
  });
}
