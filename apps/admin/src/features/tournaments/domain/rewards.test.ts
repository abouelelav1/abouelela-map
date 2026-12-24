import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseRewards, parseSponsor } from './rewards';

const read = (v: Record<string, string>) => (name: string) => v[name] ?? '';

describe('tournament rewards', () => {
  it('reads places and skips empty ones', () => {
    assert.deepEqual(parseRewards(read({ coins_1: '300', xp_1: '500', xp_3: '50' })), { ok: true, data: [{ place: 1, coins: 300, xp: 500 }, { place: 3, coins: 0, xp: 50 }] });
    assert.deepEqual(parseRewards(read({})), { ok: true, data: [] });
  });
  it('refuses bad amounts', () => {
    for (const v of ['-1', '1.5', '5001', 'abc']) assert.equal(parseRewards(read({ coins_1: v })).ok, false);
  });
  it('checks the sponsor', () => {
    assert.deepEqual(parseSponsor({ name: ' ', logoUrl: 'x', url: '' }), { ok: true, data: { name: null, logoUrl: null, url: null } });
    assert.equal(parseSponsor({ name: 'Store', logoUrl: '', url: 'https://store.example' }).ok, true);
    assert.equal(parseSponsor({ name: 'Store', logoUrl: '', url: 'http://store.example' }).ok, false);
    assert.equal(parseSponsor({ name: 'Store', logoUrl: 'javascript:alert(1)', url: '' }).ok, false);
  });
});
