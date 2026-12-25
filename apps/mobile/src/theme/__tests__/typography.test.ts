import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasArabic, lineHeightFor } from '../typography';

describe('Arabic text', () => {
  it('a Cairo line is never short enough to cut the dots of a final yeh', () => {
    // Android splits the missing height in two; the dots reach 0.44 of the size below the line.
    for (const size of [10, 11, 12, 14, 16, 20, 28, 40]) {
      const line = lineHeightFor('Cairo_700Bold', size, Math.round(size * 1.3))!;
      const below = 0.571 * size - (1.874 * size - line) / 2;
      assert.ok(below >= 0.44 * size, `${size}: ${below}`);
    }
    assert.equal(lineHeightFor('Cairo_400Regular', 14, 30), 30);
    assert.equal(lineHeightFor('Rajdhani_700Bold', 14, 15), 15);
    assert.equal(lineHeightFor('Cairo_400Regular', undefined, undefined), undefined);
  });

  it('finds Arabic letters in text made of pieces', () => {
    assert.equal(hasArabic([134, ' ', 'بطل']), true);
    assert.equal(hasArabic('LV 1'), false);
    assert.equal(hasArabic([null, false, 3]), false);
  });
});
