import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import catalogue from '../../../../../../packages/shared/seed/cosmetics.json';
import { SPARK_PLACES, hasBorderLife, sparkAt, sweepAt } from '../borderLife';
import { isOrnate } from '../frameFit';

describe('moving borders', () => {
  it('moves every border in the shop: as a loop of pictures or with its own light', () => {
    for (const b of catalogue.items.filter((i) => i.type === 'avatar_border')) {
      const art = (b.previewConfig as { art?: string }).art ?? b.slug;
      assert.ok(isOrnate(art) || hasBorderLife(art), `${b.slug}: add it to borderLife.ts`);
    }
  });
  it('loops without a jump: the light and the sparks are out at both ends', () => {
    assert.equal(sweepAt(0).opacity, 0);
    assert.equal(sweepAt(1).opacity, 0);
    for (let i = 0; i < SPARK_PLACES.length; i += 1) assert.ok(Math.abs(sparkAt(0, i) - sparkAt(1, i)) < 1e-9);
  });
  it('keeps the light inside the picture', () => {
    for (let t = 0; t <= 1; t += 0.05) assert.ok(sweepAt(t).x >= 0 && sweepAt(t).x <= 1);
  });
});
