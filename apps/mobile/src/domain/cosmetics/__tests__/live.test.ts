import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { liveKind, playableLive } from '../live';

describe('moving skins', () => {
  it('plays animated pictures and videos', () => {
    assert.equal(playableLive('https://cdn.x/skins/pharaoh.webp?v=2'), 'https://cdn.x/skins/pharaoh.webp?v=2');
    assert.equal(liveKind('https://cdn.x/a.GIF'), 'animated');
    assert.equal(liveKind('https://cdn.x/pharaoh.mp4?v=1'), 'video');
    assert.equal(playableLive('https://cdn.x/pharaoh.mp4'), 'https://cdn.x/pharaoh.mp4');
  });

  it('keeps the still skin for a link it does not know', () => {
    for (const url of ['https://cdn.x/pharaoh', 'https://cdn.x/a.txt', '', null, undefined]) assert.equal(playableLive(url), null);
  });
});
