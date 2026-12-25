import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { heroRadarValues, radarPoint, radarPolygon } from '../radar';

describe('hero radar', () => {
  it('maps ratings and difficulty to five axes', () => {
    const v = heroRadarValues({ ratings: { offense: 85, durability: 35, mobility: 75, control: 70, support: 10 }, difficulty: 'hard' });
    assert.deepEqual(v, [85, 35, 75, 70, 90]);
    const partial = heroRadarValues({ ratings: { offense: null, durability: null, mobility: null, control: null, support: null }, difficulty: 'easy' });
    assert.deepEqual(partial, [null, null, null, null, 30]);
  });

  it('draws the first axis straight up and clamps values', () => {
    const [x, y] = radarPoint(0, 5, 100, 50, 60, 60);
    assert.ok(Math.abs(x - 60) < 1e-9);
    assert.ok(Math.abs(y - 10) < 1e-9);
    assert.deepEqual(radarPoint(1, 5, 150, 50, 0, 0), radarPoint(1, 5, 100, 50, 0, 0));
    assert.equal(radarPolygon([0, 0, 0, 0, 0], 50, 10, 10).split(' ').length, 5);
  });
});
