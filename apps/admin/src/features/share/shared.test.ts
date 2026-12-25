import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isSharedKind, sharedHero, sharedPlayer, sharedPost } from './shared';

describe('shared pages', () => {
  it('leads every kind to its place in the app', () => {
    assert.equal(sharedHero('miya')?.app, 'mobapro://hero/miya');
    assert.equal(sharedPlayer('10001', { display_name: 'Ali', level: 3, achievements: 2 })?.app, 'mobapro://player/10001');
    assert.equal(sharedPost('ab-1').app, 'mobapro://community/ab-1');
  });

  it('has no page for things that do not exist', () => {
    assert.equal(sharedHero('nobody'), null);
    assert.equal(sharedPlayer('10001', null), null);
    assert.equal(sharedPlayer('x', { display_name: 'Ali', level: 3, achievements: 2 }), null);
    assert.equal(isSharedKind('users'), false);
  });
});
