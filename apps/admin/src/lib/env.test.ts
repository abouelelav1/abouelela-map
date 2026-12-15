import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isServiceRoleKey, validateSupabaseConfig } from './env';

const jwt = (payload: object) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.sig`;

describe('validateSupabaseConfig', () => {
  it('accepts a real project URL with an anon / publishable key', () => {
    const result = validateSupabaseConfig({ url: ' https://abcd.supabase.co/ ', anonKey: jwt({ role: 'anon' }) });
    assert.deepEqual(result, { ok: true, config: { url: 'https://abcd.supabase.co', anonKey: jwt({ role: 'anon' }) } });
    assert.equal(validateSupabaseConfig({ url: 'https://abcd.supabase.co', anonKey: 'sb_publishable_123' }).ok, true);
    assert.equal(validateSupabaseConfig({ url: 'http://127.0.0.1:54321', anonKey: 'sb_publishable_123' }).ok, true);
  });

  it('reports each problem', () => {
    assert.deepEqual(validateSupabaseConfig({}), { ok: false, problem: 'missing' });
    assert.deepEqual(validateSupabaseConfig({ url: 'https://abcd.supabase.co', anonKey: '  ' }), { ok: false, problem: 'missing' });
    assert.deepEqual(validateSupabaseConfig({ url: 'https://your-project-ref.supabase.co', anonKey: 'your-anon-or-publishable-key' }), { ok: false, problem: 'placeholder' });
    assert.deepEqual(validateSupabaseConfig({ url: 'not a url', anonKey: 'k' }), { ok: false, problem: 'invalid_url' });
    assert.deepEqual(validateSupabaseConfig({ url: 'http://abcd.supabase.co', anonKey: 'k' }), { ok: false, problem: 'invalid_url' });
    assert.deepEqual(validateSupabaseConfig({ url: 'ftp://abcd.supabase.co', anonKey: 'k' }), { ok: false, problem: 'invalid_url' });
  });

  it('refuses a service-role or secret key in a public variable', () => {
    assert.deepEqual(validateSupabaseConfig({ url: 'https://abcd.supabase.co', anonKey: jwt({ role: 'service_role' }) }), { ok: false, problem: 'service_role_key' });
    assert.deepEqual(validateSupabaseConfig({ url: 'https://abcd.supabase.co', anonKey: 'sb_secret_abc' }), { ok: false, problem: 'service_role_key' });
  });
});

describe('isServiceRoleKey', () => {
  it('ignores anon, malformed and opaque keys', () => {
    assert.equal(isServiceRoleKey(jwt({ role: 'anon' })), false);
    assert.equal(isServiceRoleKey('a.b.c'), false);
    assert.equal(isServiceRoleKey('sb_publishable_x'), false);
  });
});
