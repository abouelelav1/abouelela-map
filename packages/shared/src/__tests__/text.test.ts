import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canonicalJson, normalizeSearchText } from '../text';

describe('canonicalJson', () => {
  it('sorts keys recursively so Postgres jsonb key order cannot change a checksum', () => {
    const a = { b: 1, a: { d: 2, c: 3 } };
    const b = { a: { c: 3, d: 2 }, b: 1 };
    assert.equal(canonicalJson(a), canonicalJson(b));
    assert.equal(canonicalJson(a), '{"a":{"c":3,"d":2},"b":1}');
  });

  it('drops undefined values, matching JSON.stringify', () => {
    assert.equal(canonicalJson({ a: undefined, b: 1 }), '{"b":1}');
  });

  it('preserves array order (arrays are ordered data)', () => {
    assert.equal(canonicalJson([3, 1, 2]), '[3,1,2]');
  });
});

describe('normalizeSearchText', () => {
  it('unifies Arabic alef / yaa / taa-marbuta and strips diacritics', () => {
    assert.equal(normalizeSearchText('مُحَمَّد'), normalizeSearchText('محمد'));
    assert.equal(normalizeSearchText('أهلاً'), normalizeSearchText('اهلا'));
    assert.equal(normalizeSearchText('مُبارك'), normalizeSearchText('مبارك'));
  });

  it('strips Latin accents and lower-cases', () => {
    assert.equal(normalizeSearchText('Écho'), 'echo');
    assert.equal(normalizeSearchText('  Layla  '), 'layla');
  });

  it('collapses punctuation to single spaces', () => {
    assert.equal(normalizeSearchText('Layla, the Malefic Gunner!'), 'layla the malefic gunner');
  });
});
