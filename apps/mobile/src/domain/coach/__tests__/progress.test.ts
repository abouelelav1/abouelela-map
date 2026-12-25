import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Scenario } from '@abouelela/shared';

import { coachRank, EMPTY_PROGRESS, mapCoachError, mergeProgress, parseProgress, playlist, withDecision, withTest } from '../progress';

describe('coach progress', () => {
  it('keeps the best grade and the best level, with the weak points of the last test', () => {
    let p = withDecision(withDecision(EMPTY_PROGRESS, 'x', 100), 'x', 0);
    assert.equal(p.maps.x, 100);
    p = withTest(p, 'chou', { score: 80, level: 'pro', weak: ['map'] });
    p = withTest(p, 'chou', { score: 40, level: 'beginner', weak: ['combo', 'farm'] });
    assert.deepEqual(p.heroes.chou, { level: 'pro', best: 80, last: 40, weak: ['combo', 'farm'], attempts: 2 });
  });
  it('joins the phone and the account', () => {
    const phone = withTest(withDecision(EMPTY_PROGRESS, 'a', 50), 'miya', { score: 60, level: 'intermediate', weak: ['map'] });
    const account = parseProgress({ maps: { a: 100, b: 0 }, heroes: { miya: { level: 'master', best: 95, last: 20, weak: ['farm'], attempts: 3 } } });
    const m = mergeProgress(account, phone);
    assert.deepEqual(m.maps, { a: 100, b: 0 });
    assert.deepEqual(m.heroes.miya, { level: 'master', best: 95, last: 20, weak: ['farm'], attempts: 3 });
  });
  it('survives a damaged store', () => {
    assert.deepEqual(parseProgress('x'), EMPTY_PROGRESS);
    assert.deepEqual(parseProgress({ maps: { a: 'x', b: 50 }, heroes: { z: { level: 'god' } } }), { maps: { b: 50 }, heroes: {} });
  });
  it('unsolved situations come first', () => {
    const s = [{ id: 'a', roles: ['tank'] }, { id: 'b', roles: ['mage'] }, { id: 'c', roles: ['tank'] }] as unknown as Scenario[];
    assert.deepEqual(playlist(s, 'tank', { a: 100 }).map((x) => x.id), ['c', 'a']);
    assert.deepEqual(playlist(s, null, {}).length, 3);
    assert.deepEqual([0, 3, 8, 12].map((n) => coachRank(n, 12)), ['beginner', 'intermediate', 'pro', 'master']);
  });
  it('knows the server errors', () => {
    assert.deepEqual(['already used today', 'sign in required', 'account suspended', 'Network request failed', '?'].map(mapCoachError), ['today', 'signed_out', 'suspended', 'offline', 'unknown']);
  });
});
