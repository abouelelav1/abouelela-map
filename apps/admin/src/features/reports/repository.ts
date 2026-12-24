import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import type { DecisionInput, ReportRow, ReportStatus } from './domain/reports';

export const REPORTS_PAGE = 200;

export async function loadReports(db: SupabaseClient, status: ReportStatus): Promise<Result<{ rows: ReportRow[]; total: number }>> {
  // Open reports: oldest first, so nothing waits forever behind new ones.
  const { data, error, count } = await db
    .from('content_reports')
    .select('id,reported_user_id,target_type,target_id,reason,details,snapshot,status,resolution_note,created_at', { count: 'exact' })
    .eq('status', status)
    .order('created_at', { ascending: status === 'open' })
    .limit(REPORTS_PAGE);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const rows = (data ?? []) as ReportRow[];
  return ok({ rows, total: count ?? rows.length });
}

export async function resolveReport(db: SupabaseClient, id: string, decision: DecisionInput): Promise<Result<void>> {
  const { error } = await db.rpc('admin_resolve_report', { p_report_id: id, p_status: decision.status, p_note: decision.note, p_remove: decision.remove });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}
