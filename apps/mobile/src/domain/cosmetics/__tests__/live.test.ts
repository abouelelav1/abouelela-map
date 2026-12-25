import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { liveKind, playableLive } from '../live';

describe('moving skins', () => {
  it('plays animated pictures', () => {
    assert.equal(playableLive('https://cdn.x/skins/pharaoh.webp?v=2'), 'https://cdn.x/skins/pharaoh.webp?v=2');
    assert.equal(liveKind('https://cdn.x/a.GIF'), 'animated');
  });

  it('keeps the still skin for a video this version cannot play, or a link it does not know', () => {
    assert.equal(liveKind('https://cdn.x/pharaoh.mp4'), 'video');
    for (const url of ['https://cdn.x/pharaoh.mp4', 'https://cdn.x/pharaoh', '', null, undefined]) assert.equal(playableLive(url), null);
  });
});
