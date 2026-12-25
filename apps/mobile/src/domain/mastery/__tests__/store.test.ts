import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseDrillsDone, withDrill } from '../store';

describe('drills done', () => {
  it('ticks and unticks without touching other heroes', () => {
    const one = withDrill({ ling: ['a'] }, 'miya', 'x', true);
    assert.deepEqual(withDrill(one, 'miya', 'x', true), { ling: ['a'], miya: ['x'] });
    assert.deepEqual(withDrill(one, 'miya', 'x', false), { ling: ['a'], miya: [] });
  });
  it('survives a damaged store', () => {
    assert.deepEqual(parseDrillsDone(null), {});
    assert.deepEqual(parseDrillsDone([1]), {});
    assert.deepEqual(parseDrillsDone({ miya: ['x', 'x', 3], ling: 'no' }), { miya: ['x'] });
  });
});
