/**
 * Audit log presentation. Rows come only from the `audit_row_change()` triggers (migration 001),
 * so every create / edit / delete by an admin is here with the actor's id.
 */
export const AUDIT_ACTIONS = ['insert', 'update', 'delete'] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Tables the audit page can filter by (every audited table in 001 / 002). */
export const AUDITED_TABLES = [
  'heroes',
  'hero_skills',
  'hero_counters',
  'items',
  'item_components',
  'emblems',
  'battle_spells',
  'builds',
  'lane_guides',
  'lane_guide_spells',
  'lane_guide_emblems',
  'game_versions',
  'data_versions',
  'admin_roles',
  'partners',
  'partner_offers',
  'sponsored_placements',
  'cosmetic_items',
  'live_streams',
  'live_challenges',
  'arcade_games',
  'arcade_wheel',
  'coach_rewards',
  'youtube_guides',
  'player_verifications',
  'payment_orders',
  'tournaments',
  'tournament_matches',
  'match_disputes',
  'xp_missions',
  'achievements',
] as const;
export type AuditedTable = (typeof AUDITED_TABLES)[number];

export interface AuditEntry {
  id: number;
  actorId: string | null;
  action: AuditAction;
  tableName: string;
  recordId: string | null;
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  createdAt: string;
}

export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

/** Bookkeeping columns that change on every write and add nothing to a review. */
const IGNORED = new Set(['updated_at', 'created_at']);

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Field-level changes of one entry: updates list only what changed; inserts list every
 * non-empty field; deletes list what was removed. Field order is stable (alphabetical).
 */
export function diffEntry(entry: Pick<AuditEntry, 'action' | 'oldData' | 'newData'>): FieldChange[] {
  const before = entry.oldData ?? {};
  const after = entry.newData ?? {};
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((f) => !IGNORED.has(f)).sort();
  const isEmpty = (v: unknown) => v === null || v === undefined || (Array.isArray(v) && v.length === 0);
  return fields
    .filter((f) => {
      if (entry.action === 'update') return !same(before[f], after[f]);
      if (entry.action === 'insert') return !isEmpty(after[f]);
      return !isEmpty(before[f]);
    })
    .map((field) => ({ field, before: before[field] ?? null, after: after[field] ?? null }));
}

/** What a hero-level reviewer cares about: soft delete / restore / publish toggles read as their own events. */
export type AuditEvent = AuditAction | 'publish' | 'unpublish' | 'soft_delete' | 'restore';

export function auditEvent(entry: Pick<AuditEntry, 'action' | 'oldData' | 'newData'>): AuditEvent {
  if (entry.action !== 'update' || !entry.oldData || !entry.newData) return entry.action;
  const o = entry.oldData;
  const n = entry.newData;
  if (!o.deleted_at && n.deleted_at) return 'soft_delete';
  if (o.deleted_at && !n.deleted_at) return 'restore';
  const changed = diffEntry(entry).map((c) => c.field);
  if (changed.length === 1 && changed[0] === 'is_published') return n.is_published ? 'publish' : 'unpublish';
  return 'update';
}

/** Short, single-line rendering of a JSON value for the diff table. */
export function formatValue(value: unknown, locale: 'ar' | 'en', max = 140): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'string') return value.length > max ? `${value.slice(0, max - 1)}…` : value;
  if (isLocalized(value)) return formatValue(value[locale] || value.en || value.ar, locale, max);
  if (Array.isArray(value) && value.every((v) => typeof v === 'string' || typeof v === 'number')) return formatValue(value.join(', '), locale, max);
  return formatValue(JSON.stringify(value), locale, max);
}

function isLocalized(v: unknown): v is { en?: string; ar?: string } {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => k === 'en' || k === 'ar') && keys.every((k) => typeof (v as Record<string, unknown>)[k] === 'string');
}

/** Name to show for the record, from whichever snapshot exists (localized `name` when present). */
export function recordLabel(entry: Pick<AuditEntry, 'recordId' | 'oldData' | 'newData'>, locale: 'ar' | 'en'): string {
  const data = entry.newData ?? entry.oldData ?? {};
  const name = data.name;
  if (isLocalized(name)) return name[locale] || name.en || name.ar || entry.recordId || '—';
  if (typeof name === 'string' && name) return name;
  return entry.recordId ?? '—';
}

export interface AuditFilters {
  table: AuditedTable | null;
  action: AuditAction | null;
  page: number;
}

export const AUDIT_PAGE_SIZE = 30;

export function parseAuditFilters(params: Record<string, string | string[] | undefined>): AuditFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const table = one(params.table);
  const action = one(params.action);
  const page = Number.parseInt(one(params.page), 10);
  return {
    table: (AUDITED_TABLES as readonly string[]).includes(table) ? (table as AuditedTable) : null,
    action: (AUDIT_ACTIONS as readonly string[]).includes(action) ? (action as AuditAction) : null,
    page: Number.isFinite(page) && page > 0 && page <= 10_000 ? page : 1,
  };
}

/** Raw `audit_logs` row → entry (ids arrive as numbers or strings depending on the driver). */
export function toAuditEntry(row: {
  id: number | string;
  actor_id: string | null;
  action: string;
  table_name: string;
  record_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}): AuditEntry {
  return {
    id: Number(row.id),
    actorId: row.actor_id,
    action: (AUDIT_ACTIONS as readonly string[]).includes(row.action) ? (row.action as AuditAction) : 'update',
    tableName: row.table_name,
    recordId: row.record_id,
    oldData: row.old_data,
    newData: row.new_data,
    createdAt: row.created_at,
  };
}
