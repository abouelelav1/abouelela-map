import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { communityTotal, parseCommunityResults, shouldSearchCommunity } from '../community';

describe('community search', () => {
  it('parses players, teams and tournaments defensively', () => {
    const r = parseCommunityResults({
      players: [{ player_number: 10001, display_name: 'Ahmed', country_code: 'EG', level: 4 }, { player_number: null }],
      teams: [{ id: 't1', name: 'Pharaohs', tag: 'PHR', members: 3 }],
      tournaments: [{ id: 'x', title: { en: 'Cairo Cup' }, status: 'registration', starts_at: null, team_size: 5 }],
    });
    assert.equal(r.players.length, 1);
    assert.equal(r.teams[0]?.logoUrl, null);
    assert.deepEqual(r.tournaments[0]?.title, { ar: 'Cairo Cup', en: 'Cairo Cup' });
    assert.equal(communityTotal(r), 3);
    assert.equal(communityTotal(parseCommunityResults(null)), 0);
  });

  it('decides when to go online', () => {
    assert.equal(shouldSearchCommunity('a'), false);
    assert.equal(shouldSearchCommunity('7'), true);
    assert.equal(shouldSearchCommunity('#10001'), true);
    assert.equal(shouldSearchCommunity('لي'), true);
  });
});
