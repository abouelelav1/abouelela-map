import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CURRENT_PATCH_VERSION, comparePatch, currentPatch, isOlderData } from '../currentPatch';

describe('the one patch number', () => {
  it('is the newest one known, never an older or broken one', () => {
    assert.equal(currentPatch(), CURRENT_PATCH_VERSION);
    assert.equal(currentPatch(null, undefined, '', 'next'), CURRENT_PATCH_VERSION);
    assert.equal(currentPatch('1.9.62', '2.2.23'), CURRENT_PATCH_VERSION);
    assert.equal(currentPatch('99.1.2', '98.9.9'), '99.1.2');
  });

  it('compares by number, not by letters', () => {
    assert.ok(comparePatch('2.2.9', '2.2.38') < 0);
    assert.ok(comparePatch('2.10', '2.9.99') > 0);
    assert.equal(comparePatch('2.2', '2.2.0'), 0);
  });

  it('knows data written for an earlier patch', () => {
    assert.equal(isOlderData('2.2.23', '2.2.38'), true);
    assert.equal(isOlderData('2.2.38', '2.2.38'), false);
    assert.equal(isOlderData('', '2.2.38'), false);
  });
});
