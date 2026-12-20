import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { displayTier, patchMetaBadge, showcaseWord } from '../radar';

describe('showcase labels', () => {
  it('derives tiers and backdrop words from real data only', () => {
    assert.equal(displayTier({ tier: 'S', isMeta: true }), 'S+');
    assert.equal(displayTier({ tier: 'S', isMeta: false }), 'S');
    assert.equal(displayTier({ tier: null, isMeta: true }), null);
    assert.deepEqual(showcaseWord({ tier: 'A', isMeta: true }), { lead: 'META', tier: 'A' });
    assert.deepEqual(showcaseWord({ tier: 'B', isMeta: false }), { lead: 'TIER', tier: 'B' });
    assert.equal(showcaseWord({ tier: null, isMeta: false }), null);
  });
  it('stamps the meta mark with the patch', () => {
    assert.equal(patchMetaBadge({ isMeta: true, gameVersionId: '2.2.23' }), 'META 2.2.23');
    assert.equal(patchMetaBadge({ isMeta: false, gameVersionId: '2.2.23' }), null);
  });
});
