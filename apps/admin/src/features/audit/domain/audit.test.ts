import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { mapDbError } from '@/lib/db/errors';

import { AUDITED_TABLES, auditEvent, diffEntry, formatValue, parseAuditFilters, recordLabel, toAuditEntry } from './audit';

describe('diffEntry', () => {
  it('lists only changed fields on update, ignoring timestamps', () => {
    const changes = diffEntry({
      action: 'update',
      oldData: { id: 'tigreal', tier: 'A', name: { en: 'T', ar: 'ت' }, updated_at: '1' },
      newData: { id: 'tigreal', tier: 'S', name: { en: 'T', ar: 'ت' }, updated_at: '2' },
    });
    assert.deepEqual(changes, [{ field: 'tier', before: 'A', after: 'S' }]);
  });

  it('lists non-empty fields on insert and delete', () => {
    assert.deepEqual(diffEntry({ action: 'insert', oldData: null, newData: { id: 'x', tags: [], tier: null, created_at: 'n' } }).map((c) => c.field), ['id']);
    assert.deepEqual(diffEntry({ action: 'delete', oldData: { id: 'x', mana_cost: 60 }, newData: null }).map((c) => c.field), ['id', 'mana_cost']);
  });
});

describe('auditEvent', () => {
  const base = { id: 'x', is_published: true, deleted_at: null };
  it('recognises publish, soft delete and restore', () => {
    assert.equal(auditEvent({ action: 'update', oldData: base, newData: { ...base, is_published: false } }), 'unpublish');
    assert.equal(auditEvent({ action: 'update', oldData: { ...base, is_published: false }, newData: base }), 'publish');
    assert.equal(auditEvent({ action: 'update', oldData: base, newData: { ...base, deleted_at: '2026-12-15' } }), 'soft_delete');
    assert.equal(auditEvent({ action: 'update', oldData: { ...base, deleted_at: '2026-12-15' }, newData: base }), 'restore');
    assert.equal(auditEvent({ action: 'update', oldData: base, newData: { ...base, is_published: false, tier: 'S' } }), 'update');
    assert.equal(auditEvent({ action: 'insert', oldData: null, newData: base }), 'insert');
  });
});

describe('formatting', () => {
  it('renders values in the reader language', () => {
    assert.equal(formatValue({ en: 'Dawn', ar: 'الفجر' }, 'ar'), 'الفجر');
    assert.equal(formatValue({ en: 'Dawn', ar: '' }, 'ar'), 'Dawn');
    assert.equal(formatValue(['tank', 'support'], 'en'), 'tank, support');
    assert.equal(formatValue(null, 'en'), '—');
    assert.equal(formatValue(false, 'en'), 'false');
    assert.equal(formatValue('x'.repeat(200), 'en', 10), `${'x'.repeat(9)}…`);
    assert.equal(formatValue({ early: { en: 'a', ar: 'ا' } }, 'en'), '{"early":{"en":"a","ar":"ا"}}');
  });

  it('labels records by their localized name', () => {
    assert.equal(recordLabel({ recordId: 'tigreal', oldData: null, newData: { name: { en: 'Tigreal', ar: 'تيجريال' } } }, 'ar'), 'تيجريال');
    assert.equal(recordLabel({ recordId: 'abc', oldData: { name: 'Cairo Gaming' }, newData: null }, 'en'), 'Cairo Gaming');
    assert.equal(recordLabel({ recordId: null, oldData: null, newData: null }, 'en'), '—');
  });

  it('normalises rows and filters', () => {
    assert.equal(toAuditEntry({ id: '12', actor_id: null, action: 'insert', table_name: 'heroes', record_id: 'x', old_data: null, new_data: {}, created_at: 'now' }).id, 12);
    assert.deepEqual(parseAuditFilters({ table: 'heroes', action: 'delete', page: '3' }), { table: 'heroes', action: 'delete', page: 3 });
    assert.deepEqual(parseAuditFilters({ table: 'auth.users', action: 'truncate', page: '-1' }), { table: null, action: null, page: 1 });
  });
});

describe('audited tables', () => {
  it('match the audit triggers declared in the migrations', () => {
    const dir = resolve(process.cwd(), '../../supabase/migrations');
    const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).map((f) => readFileSync(resolve(dir, f), 'utf8')).join('\n');
    const direct = [...sql.matchAll(/create trigger audit_\w+ after insert(?: or update)?(?: or delete)? on public\.(\w+)/g)].map((m) => m[1]);
    const looped = [...sql.matchAll(/foreach t in array array\[([^\]]+)\] loop\s+execute format\(\s+'create trigger %I after insert or update or delete on public\.%I for each row execute function public\.audit_row_change/g)].flatMap((m) =>
      [...m[1]!.matchAll(/'(\w+)'/g)].map((x) => x[1]),
    );
    const fromSql = new Set([...direct, ...looped]);
    assert.deepEqual([...AUDITED_TABLES].sort(), [...fromSql].sort());
  });
});

describe('mapDbError', () => {
  it('maps Postgres / PostgREST codes', () => {
    assert.equal(mapDbError(null), null);
    assert.equal(mapDbError({ code: '23505' }), 'duplicate');
    assert.equal(mapDbError({ code: '23503' }), 'reference');
    assert.equal(mapDbError({ code: '23514' }), 'invalid');
    assert.equal(mapDbError({ code: '42501' }), 'forbidden');
    assert.equal(mapDbError({ code: 'PGRST116' }), 'not_found');
    assert.equal(mapDbError({ message: 'TypeError: fetch failed' }), 'network');
    assert.equal(mapDbError({ code: 'XX000', message: 'boom' }), 'unknown');
  });
});
