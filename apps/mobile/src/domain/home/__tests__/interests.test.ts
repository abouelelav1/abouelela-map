import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MAX_HEROES, toggleHero } from '../interests';

describe('favourite heroes', () => {
  it('adds, removes and never holds more than the limit', () => {
    assert.deepEqual(toggleHero(['miya'], 'layla'), ['miya', 'layla']);
    assert.deepEqual(toggleHero(['miya', 'layla'], 'miya'), ['layla']);
    const full = Array.from({ length: MAX_HEROES }, (_, i) => `h${i}`);
    assert.deepEqual(toggleHero(full, 'new'), [...full.slice(1), 'new']);
  });
});
