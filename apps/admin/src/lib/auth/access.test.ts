import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { classifyPath, decideAccess, safeNextPath, type AccessInput } from './access';

const base: AccessInput = { pathname: '/', configured: true, signedIn: false, role: null };
const decide = (over: Partial<AccessInput>) => decideAccess({ ...base, ...over });

describe('classifyPath', () => {
  it('knows the public routes and treats everything else as protected', () => {
    assert.equal(classifyPath('/login'), 'login');
    assert.equal(classifyPath('/no-access'), 'no-access');
    assert.equal(classifyPath('/not-configured'), 'not-configured');
    assert.equal(classifyPath('/auth/signout'), 'signout');
    for (const p of ['/legal/privacy', '/legal/terms', '/legal/delete-account']) {
      assert.equal(classifyPath(p), 'public');
      assert.deepEqual(decide({ pathname: p }), { action: 'next' });
      assert.deepEqual(decide({ pathname: p, configured: false }), { action: 'next' });
    }
    for (const p of ['/s/hero/miya', '/s/player/10001', '/s/post/0b1c-22']) assert.equal(classifyPath(p), 'public');
    for (const p of ['/s', '/s/hero', '/s/users/1', '/s/hero/a/b', '/s/hero/../users', '/legal', '/legal/other', '/', '/heroes', '/login/extra', '/LOGIN', '/audit']) assert.equal(classifyPath(p), 'protected');
  });
});

describe('decideAccess', () => {
  it('sends every route to setup while Supabase is not configured', () => {
    for (const pathname of ['/', '/login', '/no-access', '/heroes']) {
      assert.deepEqual(decide({ pathname, configured: false }), { action: 'redirect', to: '/not-configured' });
    }
    assert.deepEqual(decide({ pathname: '/not-configured', configured: false }), { action: 'next' });
    assert.deepEqual(decide({ pathname: '/not-configured' }), { action: 'redirect', to: '/' });
  });

  it('signed-out visitors only reach the login page, keeping their destination', () => {
    assert.deepEqual(decide({ pathname: '/login' }), { action: 'next' });
    assert.deepEqual(decide({ pathname: '/' }), { action: 'redirect', to: '/login' });
    assert.deepEqual(decide({ pathname: '/heroes', search: '?q=saber' }), { action: 'redirect', to: '/login?next=%2Fheroes%3Fq%3Dsaber' });
    assert.deepEqual(decide({ pathname: '/no-access' }), { action: 'redirect', to: '/login' });
  });

  it('signed-in users without an admin_roles row are held on /no-access', () => {
    const user = { signedIn: true, role: null } as const;
    assert.deepEqual(decide({ ...user, pathname: '/' }), { action: 'redirect', to: '/no-access' });
    assert.deepEqual(decide({ ...user, pathname: '/heroes' }), { action: 'redirect', to: '/no-access' });
    assert.deepEqual(decide({ ...user, pathname: '/login' }), { action: 'redirect', to: '/no-access' });
    assert.deepEqual(decide({ ...user, pathname: '/no-access' }), { action: 'next' });
  });

  it('both admin roles get in; admins are moved off the auth screens', () => {
    for (const role of ['super_admin', 'content_editor'] as const) {
      assert.deepEqual(decide({ signedIn: true, role, pathname: '/' }), { action: 'next' });
      assert.deepEqual(decide({ signedIn: true, role, pathname: '/heroes' }), { action: 'next' });
      assert.deepEqual(decide({ signedIn: true, role, pathname: '/login' }), { action: 'redirect', to: '/' });
      assert.deepEqual(decide({ signedIn: true, role, pathname: '/no-access' }), { action: 'redirect', to: '/' });
    }
  });

  it('sign-out is always reachable once configured', () => {
    assert.deepEqual(decide({ pathname: '/auth/signout' }), { action: 'next' });
    assert.deepEqual(decide({ pathname: '/auth/signout', signedIn: true }), { action: 'next' });
  });
});

describe('safeNextPath', () => {
  it('keeps same-origin admin paths', () => {
    assert.equal(safeNextPath('/heroes'), '/heroes');
    assert.equal(safeNextPath('%2Fheroes%3Fq%3Dsaber'), '/heroes?q=saber');
  });

  it('blocks open redirects and loops', () => {
    for (const bad of [
      null,
      '',
      'https://evil.com',
      '//evil.com',
      '/\\evil.com',
      '%2F%2Fevil.com',
      'evil.com',
      '/x?u=https://evil.com',
      '/\u0000x',
      '%E0%A4%A',
      '/login',
      '/no-access',
      '/auth/signout',
    ]) {
      assert.equal(safeNextPath(bad), '/', String(bad));
    }
  });
});
