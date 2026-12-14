import assert from 'node:assert/strict';
import { test } from 'node:test';

import { heroGuideScore } from '../score';

test('guide score is the mean of the three strongest editorial ratings on a 0–10 scale', () => {
  assert.equal(heroGuideScore({ ratings: { durability: 90, offense: 30, control: 90, mobility: 45, support: 70 } }), 8.3);
  assert.equal(heroGuideScore({ ratings: { durability: 0, offense: 0, control: 0, mobility: 0, support: 0 } }), 0);
  assert.equal(heroGuideScore({ ratings: { durability: 100, offense: 100, control: 100, mobility: 100, support: 100 } }), 10);
});
