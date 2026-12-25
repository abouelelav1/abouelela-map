import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hoursLeft, mapRequestError, parseLfgRequests, postAction, timeLeftLabel, waitingCount } from '../requests';
import type { LfgPostItem } from '../rules';

const NOW = Date.parse('2026-12-25T18:00:00Z');
const post = (over: Partial<LfgPostItem> = {}): LfgPostItem => ({
  id: 'p1', userId: 'owner', authorName: 'A', authorNumber: 1, kind: 'team_looking_for_player', teamId: 't', teamName: 'T', teamTag: 'TT', roles: ['tank'], rank: 'epic',
  serverId: '1', totalMatches: 10, minTotalMatches: 0, languages: ['ar'], note: null, expiresAt: '2026-12-27T18:00:00Z', createdAt: '', ...over,
});
const row = (over: Record<string, unknown> = {}) => ({ id: 'r1', post_id: 'p1', incoming: true, joins_me: false, status: 'pending', post_live: true, team_id: 't', team_name: 'T', team_tag: 'TT', other_name: 'Ana', other_number: '7', other_rank: 'mythic', other_matches: 900, other_heroes: ['layla'], ...over });

describe('squad requests', () => {
  it('reads server rows and drops what it does not know', () => {
    const [r, ...rest] = parseLfgRequests([row(), row({ id: 'x', status: 'later' }), { status: 'pending' }]);
    assert.equal(rest.length, 0);
    assert.deepEqual([r!.otherNumber, r!.otherRank, r!.gameId, r!.otherHeroes], [7, 'mythic', null, ['layla']]);
    assert.equal(parseLfgRequests([row({ other_rank: 'king', other_matches: null })])[0]!.otherRank, null);
    assert.deepEqual(parseLfgRequests(null), []);
  });

  it('chooses the button of a post', () => {
    const list = parseLfgRequests([row(), row({ id: 'r2', status: 'declined' })]);
    assert.equal(waitingCount(list), 1);
    assert.deepEqual(postAction(post(), 'owner', list, 1, NOW), { kind: 'mine', ended: false, waiting: 1 });
    assert.deepEqual(postAction(post({ expiresAt: '2026-12-25T17:00:00Z' }), 'owner', [], 1, NOW), { kind: 'mine', ended: true, waiting: 0 });
    assert.deepEqual(postAction(post(), 'me', [], 0, NOW), { kind: 'apply' });
    assert.deepEqual(postAction(post(), 'me', parseLfgRequests([row({ incoming: false, status: 'declined' })]), 0, NOW), { kind: 'sent', status: 'declined' });
    const player = post({ kind: 'player_looking_for_team', teamId: null });
    assert.deepEqual(postAction(player, 'me', [], 0, NOW), { kind: 'needs_team' });
    assert.deepEqual(postAction(player, 'me', [], 2, NOW), { kind: 'invite' });
  });

  it('says how long a post still has', () => {
    assert.equal(hoursLeft('2026-12-25T18:05:00Z', NOW), 1);
    assert.equal(timeLeftLabel('2026-12-27T18:00:00Z', true, NOW), 'فاضل 48 ساعة');
    assert.equal(timeLeftLabel('2026-12-25T20:00:00Z', true, NOW), 'فاضل ساعتين');
    assert.equal(timeLeftLabel('2026-12-25T23:00:00Z', true, NOW), 'فاضل 5 ساعات');
    assert.equal(timeLeftLabel('2026-12-25T17:00:00Z', false, NOW), 'Ended');
  });

  it('names server errors', () => {
    assert.equal(mapRequestError('lfg post not available'), 'post_ended');
    assert.equal(mapRequestError('team is full'), 'team_full');
    assert.equal(mapRequestError('active seasonal verification required'), 'verification_required');
    assert.equal(mapRequestError('boom'), 'unknown');
    assert.equal(mapRequestError(undefined), 'unknown');
  });
});
