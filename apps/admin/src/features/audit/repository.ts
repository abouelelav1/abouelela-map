import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import { AUDIT_PAGE_SIZE, toAuditEntry, type AuditEntry, type AuditFilters } from './domain/audit';

const COLUMNS = 'id,actor_id,action,table_name,record_id,old_data,new_data,created_at';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type Row = Parameters<typeof toAuditEntry>[0];

export interface AuditPage {
  entries: AuditEntry[];
  total: number;
  pages: number;
}

/** Admins can read `audit_logs` (RLS); nobody can write it except the triggers. */
export async function listAudit(db: SupabaseClient, filters: AuditFilters): Promise<Result<AuditPage>> {
  const from = (filters.page - 1) * AUDIT_PAGE_SIZE;
  let query = db.from('audit_logs').select(COLUMNS, { count: 'exact' });
  if (filters.table) query = query.eq('table_name', filters.table);
  if (filters.action) query = query.eq('action', filters.action);
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, from + AUDIT_PAGE_SIZE - 1);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const total = count ?? 0;
  return ok({ entries: (data as Row[]).map(toAuditEntry), total, pages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)) });
}

export async function recentAudit(db: SupabaseClient, limit = 8): Promise<Result<AuditEntry[]>> {
  const { data, error } = await db.from('audit_logs').select(COLUMNS).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok((data as Row[]).map(toAuditEntry));
}

export async function countAuditSince(db: SupabaseClient, since: Date): Promise<Result<number>> {
  const { count, error } = await db.from('audit_logs').select('id', { count: 'exact', head: true }).gte('created_at', since.toISOString());
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok(count ?? 0);
}

/** A hero's own history plus every change to its skills (matched on the snapshot's hero_id). */
export async function heroHistory(db: SupabaseClient, heroId: string, limit = 100): Promise<Result<AuditEntry[]>> {
  if (!SLUG.test(heroId)) return fail('invalid');
  const { data, error } = await db
    .from('audit_logs')
    .select(COLUMNS)
    .or(
      [
        `and(table_name.eq.heroes,record_id.eq.${heroId})`,
        `and(table_name.eq.hero_skills,new_data->>hero_id.eq.${heroId})`,
        `and(table_name.eq.hero_skills,old_data->>hero_id.eq.${heroId})`,
      ].join(','),
    )
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok((data as Row[]).map(toAuditEntry));
}

/** Display names for actors (admins can read all profiles under RLS). Missing ids are simply absent. */
export async function actorNames(db: SupabaseClient, ids: readonly (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map();
  const { data } = await db.from('profiles').select('id,display_name').in('id', unique);
  return new Map((data ?? []).map((p: { id: string; display_name: string }) => [p.id, p.display_name]));
}
