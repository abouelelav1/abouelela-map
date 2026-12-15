import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LOGIN_ERRORS } from '../auth/loginErrors';
import { ADMIN_ROLES, CAPABILITIES } from '../auth/roles';
import { ar } from './ar';
import { en } from './en';
import { dirFor, parseLocale } from './index';

function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keyPaths(v, prefix ? `${prefix}.${k}` : k));
}

function leaves(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(leaves);
  if (typeof value === 'object' && value) return Object.values(value).flatMap(leaves);
  return [];
}

describe('admin dictionaries', () => {
  it('Arabic and English have exactly the same keys', () => {
    assert.deepEqual(keyPaths(ar).sort(), keyPaths(en).sort());
    assert.equal(ar.notConfigured.steps.length, en.notConfigured.steps.length);
  });

  it('have no empty strings', () => {
    for (const text of [...leaves(ar), ...leaves(en)]) assert.ok(text.trim().length > 0);
  });

  it('cover every login error, role and capability', () => {
    for (const dict of [ar, en]) {
      for (const code of LOGIN_ERRORS) assert.ok(dict.login.errors[code]);
      for (const role of ADMIN_ROLES) assert.ok(dict.roles[role]);
      for (const c of CAPABILITIES) assert.ok(dict.capabilities[c]);
    }
  });

  it('Arabic is the default and is right-to-left', () => {
    assert.equal(parseLocale(undefined), 'ar');
    assert.equal(parseLocale('fr'), 'ar');
    assert.equal(parseLocale('en'), 'en');
    assert.equal(dirFor('ar'), 'rtl');
    assert.equal(dirFor('en'), 'ltr');
  });
});
