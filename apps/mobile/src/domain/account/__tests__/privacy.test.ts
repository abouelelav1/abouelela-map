import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_PRIVACY, deleteAccountError, isDeleteConfirmation, parsePrivacy, privacyRow } from '../privacy';

describe('privacy settings', () => {
  it('parses rows with safe defaults', () => {
    assert.deepEqual(parsePrivacy(null), DEFAULT_PRIVACY);
    assert.deepEqual(parsePrivacy({ profile_visibility: 'followers', hide_activity: true, show_on_leaderboard: false }), {
      visibility: 'followers',
      hideActivity: true,
      showOnLeaderboard: false,
    });
    assert.equal(parsePrivacy({ profile_visibility: 'weird' }).visibility, 'public');
  });

  it('round-trips to a database row', () => {
    assert.deepEqual(privacyRow({ visibility: 'private', hideActivity: true, showOnLeaderboard: false }), {
      profile_visibility: 'private',
      hide_activity: true,
      show_on_leaderboard: false,
    });
  });

  it('accepts DELETE or امسح as the deletion confirmation', () => {
    assert.equal(isDeleteConfirmation(' delete '), true);
    assert.equal(isDeleteConfirmation('امسح'), true);
    assert.equal(isDeleteConfirmation('yes'), false);
  });

  it('maps server refusals', () => {
    assert.equal(deleteAccountError({ hint: 'team_captain' }), 'team_captain');
    assert.equal(deleteAccountError({ hint: 'active_tournament' }), 'active_tournament');
    assert.equal(deleteAccountError({ message: 'fetch failed' }), 'offline');
    assert.equal(deleteAccountError(null), 'unknown');
  });
});
