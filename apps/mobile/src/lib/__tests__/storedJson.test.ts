import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseStoredJson } from '../storedJson';

describe('parseStoredJson', () => {
  it('parses a stored value', () => {
    assert.deepEqual(parseStoredJson<{ a: number }>('{"a":1}', { a: 0 }), { a: 1 });
    assert.deepEqual(parseStoredJson<number[]>('[1,2]', []), [1, 2]);
  });

  it('returns the fallback when nothing was stored', () => {
    const fallback = { empty: true };
    assert.equal(parseStoredJson(null, fallback), fallback);
    assert.equal(parseStoredJson(undefined, fallback), fallback);
    assert.equal(parseStoredJson('', fallback), fallback);
  });

  it('returns the fallback for truncated or non-JSON text', () => {
    const fallback: number[] = [];
    assert.equal(parseStoredJson('[{"a":', fallback), fallback);
    assert.equal(parseStoredJson('not json at all', fallback), fallback);
  });
});
