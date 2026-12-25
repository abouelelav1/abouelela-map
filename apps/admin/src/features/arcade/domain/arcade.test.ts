import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { coinsPerDay, validateGame, validateReward, validateSlice } from './arcade';

describe('admin arena domain', () => {
  it('checks the daily limits', () => {
    assert.deepEqual(validateGame('shadow', '50', '40', true), { ok: true, data: { slug: 'shadow', coins_per_day: 50, xp_per_day: 40, is_active: true } });
    for (const bad of ['-1', '1001', '5.5', '']) assert.equal(validateGame('shadow', bad, '0', true).ok, false, bad);
    assert.equal(validateGame('poker', '1', '1', true).ok, false);
  });
  it('a piece has no amount and every slice has a chance', () => {
    assert.deepEqual(validateSlice('5', 'piece', '99', '2'), { ok: true, data: { slot: 5, kind: 'piece', amount: 0, weight: 2 } });
    assert.equal(validateSlice('5', 'coins', '0', '2').ok, false);
    assert.equal(validateSlice('5', 'coins', '10', '0').ok, false);
    assert.equal(validateSlice('8', 'coins', '10', '1').ok, false);
  });
  it('checks the coach prizes', () => {
    assert.deepEqual(validateReward('map', '5', '15', '5'), { ok: true, data: { kind: 'map', coins: 5, xp: 15, per_day: 5 } });
    assert.equal(validateReward('map', '201', '15', '5').ok, false);
    assert.equal(validateReward('gift', '5', '15', '5').ok, false);
  });
  it('adds up a full day', () => {
    assert.equal(coinsPerDay([{ coins_per_day: 50, is_active: true }, { coins_per_day: 80, is_active: false }], [{ slot: 0, kind: 'coins', amount: 20, weight: 1 }, { slot: 1, kind: 'xp', amount: 50, weight: 1 }]), 117);
  });
});
