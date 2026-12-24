import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mapModerationError, parseBlockedPlayers, reportParams } from '../rules';

describe('moderation rules', () => {
  it('builds report arguments and drops empty details', () => {
    assert.deepEqual(reportParams({ type: 'player', playerNumber: 1042 }, 'spam', '   '), {
      p_type: 'player', p_target: '1042', p_reason: 'spam', p_details: null,
    });
    const long = reportParams({ type: 'team', id: 'abc' }, 'other', 'x'.repeat(900));
    assert.equal(long.p_target, 'abc');
    assert.equal(long.p_details?.length, 500);
  });

  it('maps database errors without leaking the raw text', () => {
    assert.equal(mapModerationError('sign in required'), 'signed_out');
    assert.equal(mapModerationError('content not found'), 'not_found');
    assert.equal(mapModerationError('report limit reached'), 'report_limit');
    assert.equal(mapModerationError('block limit reached'), 'block_limit');
    assert.equal(mapModerationError('cannot block yourself'), 'self');
    assert.equal(mapModerationError('TypeError: Failed to fetch'), 'offline');
    assert.equal(mapModerationError('relation does not exist'), 'unknown');
    assert.equal(mapModerationError(null), 'unknown');
  });

  it('reads the block list and skips broken rows', () => {
    assert.deepEqual(parseBlockedPlayers([{ player_number: '7', display_name: ' Ali ' }, { player_number: null }, { player_number: 9, display_name: null }]), [
      { playerNumber: 7, displayName: 'Ali' },
      { playerNumber: 9, displayName: '#9' },
    ]);
    assert.deepEqual(parseBlockedPlayers(null), []);
  });
});
