import assert from 'node:assert/strict';
import { test } from 'node:test';

import { heroGuideScore } from '../score';

const ratings = (best: number) => ({ durability: best, offense: 20, control: 20, mobility: 20, support: 20 });

test('tier sets the baseline and the strongest editorial rating moves it by up to ±1', () => {
  assert.equal(heroGuideScore({ tier: 'S', ratings: ratings(100) }), 9.5);
  assert.equal(heroGuideScore({ tier: 'B', ratings: ratings(95) }), 7.4);
  assert.equal(heroGuideScore({ tier: 'C', ratings: ratings(50) }), 5.5);
  assert.equal(heroGuideScore({ tier: null, ratings: { durability: 0, offense: 0, control: 0, mobility: 0, support: 0 } }), 5);
});

test('score stays inside 0–10', () => {
  for (const tier of ['S', 'A', 'B', 'C', null] as const) {
    for (const best of [0, 50, 100]) {
      const score = heroGuideScore({ tier, ratings: ratings(best) });
      assert.ok(score >= 0 && score <= 10, `${tier} ${best} -> ${score}`);
    }
  }
});

test('handles nullable ratings on reference heroes safely', () => {
  const partial = heroGuideScore({ tier: null, ratings: { durability: 70, offense: 80, control: 60, mobility: null, support: null } });
  assert.ok(Number.isFinite(partial) && partial >= 0 && partial <= 10);
  const allNull = heroGuideScore({ tier: null, ratings: { durability: null, offense: null, control: null, mobility: null, support: null } });
  assert.equal(allNull, 6);
});
