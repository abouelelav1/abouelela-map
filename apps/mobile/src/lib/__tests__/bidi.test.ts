import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { keepLtr } from '../bidi';

describe('keepLtr', () => {
  it('isolates numbers and Latin text, not Arabic', () => {
    assert.equal(keepLtr('0 / 2'), '\u20660 / 2\u2069');
    assert.equal(keepLtr('المركز #2'), 'المركز #2');
    assert.equal(keepLtr(''), '');
  });
});
