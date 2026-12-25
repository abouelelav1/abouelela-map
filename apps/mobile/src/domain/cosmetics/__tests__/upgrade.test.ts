import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { boltFlash, boltPoints, upgradeEffects } from '../upgrade';

describe('upgrade effects', () => {
  it('+1 to +3 shimmer, +4 glows, +7 has energy lines, +10 is MAX', () => {
    for (const n of [1, 2, 3]) assert.deepEqual({ ...upgradeEffects(n), shimmer: 0 }, { shimmer: 0, glow: 0, sparks: 0, bolts: 0, max: false });
    for (const n of [4, 5, 6]) assert.ok(upgradeEffects(n).glow > 0 && upgradeEffects(n).sparks > 0 && upgradeEffects(n).bolts === 0);
    for (const n of [7, 8, 9]) assert.ok(upgradeEffects(n).bolts > 0 && !upgradeEffects(n).max);
    assert.ok(upgradeEffects(10).max);
  });

  it('never gets weaker, and a level outside the range is safe', () => {
    for (let n = 1; n <= 10; n += 1) {
      const [a, b] = [upgradeEffects(n - 1), upgradeEffects(n)];
      assert.ok(b.shimmer >= a.shimmer && b.glow >= a.glow && b.sparks >= a.sparks && b.bolts >= a.bolts, `+${n}`);
    }
    assert.deepEqual(upgradeEffects(99), upgradeEffects(10));
    assert.deepEqual(upgradeEffects(Number.NaN), upgradeEffects(0));
    assert.equal(upgradeEffects(0).shimmer, 0);
  });

  it('bolts stay in their box and flash between dark and bright', () => {
    for (let s = 0; s < 8; s += 1) for (const v of boltPoints(s).split(/[ ,]/).map(Number)) assert.ok(v >= -10 && v <= 110, String(v));
    for (let i = 0; i < 4; i += 1) for (let t = 0; t <= 1; t += 0.05) assert.ok(boltFlash(t, i, 4) >= 0 && boltFlash(t, i, 4) <= 1);
  });
});
