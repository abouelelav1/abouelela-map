import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STARTER_MISSIONS, validateMissionInput } from './missions';

describe('admin XP missions domain', () => {
  it('validates all starter missions without errors', () => {
    for (const m of STARTER_MISSIONS) {
      const res = validateMissionInput({
        ...m,
        descriptionAr: m.descriptionAr ?? undefined,
        descriptionEn: m.descriptionEn ?? undefined,
      });
      assert.equal(res.ok, true, `starter mission ${m.slug} should be valid`);
    }
  });

  it('rejects out-of-range targets, xp rewards and invalid event keys', () => {
    const base = {
      slug: 'daily-test-1',
      titleAr: 'مهمة تجريبية',
      titleEn: 'Test Mission',
      cadence: 'daily',
      eventKey: 'daily_login',
      targetCount: 1,
      xpReward: 50,
    };
    assert.deepEqual(validateMissionInput({ ...base, targetCount: 101 }), { ok: false, error: 'bad_target' });
    assert.deepEqual(validateMissionInput({ ...base, xpReward: 1500 }), { ok: false, error: 'bad_xp' });
    assert.deepEqual(validateMissionInput({ ...base, eventKey: 'hacked_event' }), { ok: false, error: 'bad_event_key' });
    assert.deepEqual(validateMissionInput({ ...base, cadence: 'yearly' }), { ok: false, error: 'bad_cadence' });
    assert.deepEqual(validateMissionInput({ ...base, coinsReward: -1 }), { ok: false, error: 'bad_coins' });
    assert.deepEqual(validateMissionInput({ ...base, coinsReward: 10001 }), { ok: false, error: 'bad_coins' });
    const valid = validateMissionInput({ ...base, coinsReward: 20 });
    assert.ok(valid.ok && valid.data.coinsReward === 20);
    const xpOnly = validateMissionInput(base);
    assert.ok(xpOnly.ok && xpOnly.data.coinsReward === 0);
  });
});
