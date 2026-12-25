import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { lobbyLayout, winBar } from '../lobby';

describe('home lobby layout', () => {
  for (const [w, h, inset] of [[320, 568, 20], [360, 740, 24], [384, 850, 32], [412, 915, 40], [800, 1280, 24]] as const)
    it(`keeps the platform on the stage at ${w}x${h}`, () => {
      const l = lobbyLayout(w, h, inset);
      assert.ok(l.feet.start > w * 0.25 && l.feet.start < w * 0.5, 'on the side of the name plate');
      assert.ok(l.feet.top < l.height);
      assert.ok(l.picture.end + l.picture.width === w, 'the picture reaches the name plate side');
      assert.ok(l.picture.end <= 0);
      assert.ok(l.picture.top + l.picture.height >= l.height, 'no gap under the picture');
      assert.ok(l.figure >= 150, `room for the character: ${l.figure}`);
    });

  it('takes about 40% of a normal phone', () => {
    const { height } = lobbyLayout(384, 850, 32);
    assert.ok(height / 850 > 0.38 && height / 850 < 0.46);
  });

  it('win-rate bars stay inside their track', () => {
    assert.equal(winBar(0.3), 0.05);
    assert.equal(winBar(0.9), 1);
    assert.ok(winBar(0.55) > winBar(0.52));
  });
});
