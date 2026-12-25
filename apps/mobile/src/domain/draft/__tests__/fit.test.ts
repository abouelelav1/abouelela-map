import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import type { Hero } from '@abouelela/shared';

import { fitPercent, fitTags } from '../fit';

const { heroes } = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as { heroes: Hero[] };

describe('draft fit', () => {
  it('keeps the order of the engine and stays a percentage', () => {
    let last = 0;
    for (let s = 5; s <= 99; s++) {
      const p = fitPercent(s);
      assert.ok(p >= last && p > 0 && p < 100, `${s} → ${p}`);
      last = p;
    }
    assert.equal(fitPercent(38), 60);
    assert.equal(fitPercent(0), fitPercent(5));
    assert.equal(fitPercent(120), fitPercent(99));
  });
  it('gives every hero two or three different tags', () => {
    for (const h of heroes) {
      const tags = fitTags(h, []);
      assert.ok(tags.length >= 2 && tags.length <= 3 && new Set(tags).size === tags.length, `${h.id}: ${tags.join()}`);
    }
  });
  it('puts what the draft needs first', () => {
    const tigreal = heroes.find((h) => h.id === 'tigreal')!;
    assert.equal(fitTags(tigreal, [{ kind: 'need', need: 'peel' }])[0], 'peel');
  });
});
