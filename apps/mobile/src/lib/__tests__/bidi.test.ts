import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { keepLtr, keepNumbers } from '../bidi';

describe('keepLtr', () => {
  it('isolates numbers and Latin text, not Arabic', () => {
    assert.equal(keepLtr('0 / 2'), '\u20660 / 2\u2069');
    assert.equal(keepLtr('المركز #2'), 'المركز #2');
    assert.equal(keepLtr(''), '');
  });
});

describe('keepNumbers', () => {
  it('keeps the sign and the percent mark in place inside Arabic', () => {
    assert.equal(keepNumbers('بفارق +4.7% في الفوز'), 'بفارق \u2066+4.7%\u2069 في الفوز');
    assert.equal(keepNumbers('70%+ كاونتر'), '\u206670%+\u2069 كاونتر');
  });
  it('leaves plain numbers, dates and English alone', () => {
    for (const same of ['5 لاعيبة', 'win rate +4.7%', '2026/12/25']) assert.equal(keepNumbers(same), same);
  });
});
