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
    assert.equal(patchMetaBadge({ isMeta: true, gameVersionId: '2.2.23' }), 'META 2.2.23');
    assert.equal(patchMetaBadge({ isMeta: false, gameVersionId: '2.2.23' }), null);
  });
});
