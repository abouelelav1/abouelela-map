import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { mapAuthError, validateLoginInput } from './loginErrors';
import { ADMIN_ROLES, CAPABILITIES, ROLE_CAPABILITIES, can, parseAdminRole } from './roles';

describe('admin roles', () => {
  it('match the public.admin_role enum in the database', () => {
    const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/001_v1_schema.sql'), 'utf8');
    const match = /create type public\.admin_role as enum \(([^)]*)\)/.exec(sql);
    assert.ok(match?.[1], 'admin_role enum not found');
    const dbRoles = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.deepEqual([...ADMIN_ROLES].sort(), dbRoles.sort());
  });

  it('parses only known roles', () => {
    assert.equal(parseAdminRole('super_admin'), 'super_admin');
    assert.equal(parseAdminRole('content_editor'), 'content_editor');
    for (const bad of [null, undefined, '', 'admin', 'tournament_referee', 1, { role: 'super_admin' }]) assert.equal(parseAdminRole(bad), null);
  });

  it('only super_admin manages admins; no role can do nothing', () => {
    assert.equal(can('super_admin', 'admins.manage'), true);
    assert.equal(can('content_editor', 'admins.manage'), false);
    assert.equal(can('content_editor', 'content.write'), true);
    for (const c of CAPABILITIES) assert.equal(can(null, c), false);
    for (const role of ADMIN_ROLES) for (const c of ROLE_CAPABILITIES[role]) assert.ok(CAPABILITIES.includes(c));
  });
});

describe('login input and errors', () => {
  it('validates input before calling Supabase', () => {
    assert.equal(validateLoginInput('', 'x'), 'missing_fields');
    assert.equal(validateLoginInput('a@b.co', ''), 'missing_fields');
    assert.equal(validateLoginInput('not-an-email', 'x'), 'invalid_email');
    assert.equal(validateLoginInput(' admin@abouelela.app ', 'x'), null);
  });

  it('maps Supabase errors to stable codes', () => {
    assert.equal(mapAuthError(null), null);
    assert.equal(mapAuthError({ code: 'invalid_credentials', status: 400 }), 'invalid_credentials');
    assert.equal(mapAuthError({ code: 'email_not_confirmed', status: 400 }), 'email_not_confirmed');
    assert.equal(mapAuthError({ code: 'over_request_rate_limit', status: 429 }), 'rate_limited');
    assert.equal(mapAuthError({ name: 'AuthRetryableFetchError', status: 0 }), 'network');
    assert.equal(mapAuthError({ message: 'TypeError: fetch failed' }), 'network');
    assert.equal(mapAuthError({ code: 'unexpected_failure', status: 500 }), 'unknown');
  });
});
