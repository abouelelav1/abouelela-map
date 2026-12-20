import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasFullRadar, heroRadarValues, metaLabel, radarPoint, radarPolygon } from '../radar';

describe('hero radar', () => {
  it('maps ratings and difficulty to five axes', () => {
    const v = heroRadarValues({ ratings: { offense: 85, durability: 35, mobility: 75, control: 70, support: 10 }, difficulty: 'hard' });
    assert.deepEqual(v, [85, 35, 75, 70, 90]);
    assert.equal(hasFullRadar(v), true);
    const partial = heroRadarValues({ ratings: { offense: null, durability: null, mobility: null, control: null, support: null }, difficulty: 'easy' });
    assert.equal(hasFullRadar(partial), false);
  });

  it('draws the first axis straight up and clamps values', () => {
    const [x, y] = radarPoint(0, 5, 100, 50, 60, 60);
    assert.ok(Math.abs(x - 60) < 1e-9);
    assert.ok(Math.abs(y - 10) < 1e-9);
    assert.deepEqual(radarPoint(1, 5, 150, 50, 0, 0), radarPoint(1, 5, 100, 50, 0, 0));
    assert.equal(radarPolygon([0, 0, 0, 0, 0], 50, 10, 10).split(' ').length, 5);
  });

  it('labels meta tiers without inventing a tier', () => {
    assert.equal(metaLabel({ tier: 'S', isMeta: true }), 'META S');
    assert.equal(metaLabel({ tier: 'A', isMeta: false }), 'TIER A');
    assert.equal(metaLabel({ tier: null, isMeta: false }), null);
  });
});
