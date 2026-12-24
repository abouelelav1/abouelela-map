import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  filterLfgPosts,
  mapLfgError,
  validateCreateLfgInput,
  type LfgPostItem,
} from '../rules';

describe('LFG domain rules', () => {
  it('validates player and team LFG posts strictly', () => {
    const validPlayer = validateCreateLfgInput({
      kind: 'player_looking_for_team',
      teamId: 'ignored-for-player',
      roles: ['fighter', 'marksman', 'fighter'],
      rank: 'mythic',
      minTotalMatches: 0,
      languages: ['ar'],
      note: '  Active 9PM Cairo time  ',
    });
    assert.equal(validPlayer.ok, true);
    if (validPlayer.ok) {
      assert.equal(validPlayer.value.teamId, null);
      assert.deepEqual(validPlayer.value.roles, ['fighter', 'marksman']);
      assert.equal(validPlayer.value.note, 'Active 9PM Cairo time');
    }

    assert.deepEqual(
      validateCreateLfgInput({
        kind: 'team_looking_for_player',
        teamId: null,
        roles: ['tank'],
        rank: 'mythical_glory',
        minTotalMatches: 1500,
        languages: ['ar', 'en'],
        note: '',
      }),
      { ok: false, error: 'team_required' },
    );

    assert.deepEqual(
      validateCreateLfgInput({
        kind: 'player_looking_for_team',
        teamId: null,
        roles: [],
        rank: 'epic',
        minTotalMatches: 0,
        languages: ['ar'],
        note: '',
      }),
      { ok: false, error: 'bad_roles' },
    );
  });

  it('filters posts by kind, role and minimum rank tier', () => {
    const posts: LfgPostItem[] = [
      {
        id: '1',
        userId: 'u1',
        authorName: 'Ali',
        authorNumber: null,
        kind: 'player_looking_for_team',
        teamId: null,
        teamName: null,
        teamTag: null,
        roles: ['marksman', 'fighter'],
        rank: 'mythical_honor',
        serverId: '4021',
        totalMatches: 3200,
        minTotalMatches: 0,
        languages: ['ar'],
        note: null,
        expiresAt: '2026-12-30T00:00:00Z',
        createdAt: '2026-12-16T00:00:00Z',
      },
      {
        id: '2',
        userId: 'u2',
        authorName: 'Omar',
        authorNumber: null,
        kind: 'team_looking_for_player',
        teamId: 't1',
        teamName: 'Cairo Kings',
        teamTag: 'CKS',
        roles: ['tank', 'support'],
        rank: 'epic',
        serverId: '4021',
        totalMatches: 900,
        minTotalMatches: 500,
        languages: ['ar', 'en'],
        note: 'Need roamer',
        expiresAt: '2026-12-30T00:00:00Z',
        createdAt: '2026-12-16T00:00:00Z',
      },
    ];

    assert.equal(filterLfgPosts(posts, { kind: 'all', role: 'all', minRank: 'mythic' }).length, 1);
    assert.equal(filterLfgPosts(posts, { kind: 'team_looking_for_player', role: 'tank', minRank: 'all' }).length, 1);
    assert.equal(filterLfgPosts(posts, { kind: 'player_looking_for_team', role: 'mage', minRank: 'all' }).length, 0);
  });

  it('maps database trigger errors cleanly', () => {
    assert.equal(mapLfgError({ message: 'active seasonal verification required' }), 'verification_required');
    assert.equal(mapLfgError({ message: 'active LFG post limit reached (3)' }), 'post_limit_reached');
    assert.equal(mapLfgError({ message: 'only the team captain can post for the team' }), 'captain_only');
  });
});
