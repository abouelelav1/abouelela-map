import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { displayTier, patchMetaBadge } from '../radar';

describe('showcase labels', () => {
  it('derives tiers from real data only', () => {
    assert.equal(displayTier({ tier: 'S', isMeta: true }), 'S+');
    assert.equal(displayTier({ tier: 'S', isMeta: false }), 'S');
    assert.equal(displayTier({ tier: null, isMeta: true }), null);
  });
  it('stamps the meta mark with the patch', () => {
    assert.equal(patchMetaBadge({ isMeta: true }), 'META');
    assert.equal(patchMetaBadge({ isMeta: false }), null);
  });
});
