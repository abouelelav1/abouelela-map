import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { detailsRow, rankBadgeKey, parsePlayerProfile, parseProfileDetails, toggleIn, validateDetails } from '../profileExtras';

describe('player profile extras', () => {
  it('parses the public profile and drops unknown values', () => {
    const p = parsePlayerProfile({
      bio: 'Jungle main',
      in_game_rank: 'mythic',
      roles: ['assassin'],
      main_heroes: ['ling'],
      languages: ['ar', 'xx'],
      play_times: ['evening', 'noon'],
      game_verified: true,
      showcase: [{ slug: 'first-steps', title: { en: 'First Steps' }, category: 'general' }],
      activity: [{ type: 'achievement', at: '2026-12-19T10:00:00Z', title: { ar: 'أول خطوة', en: 'First Steps' } }, { type: 'weird', at: 'x' }],
    });
    assert.ok(p);
    assert.deepEqual(p.languages, ['ar']);
    assert.deepEqual(p.playTimes, ['evening']);
    assert.equal(p.showcase[0]?.title.ar, 'First Steps');
    assert.equal(p.activity?.length, 1);
    assert.equal(parsePlayerProfile(null), null);
    assert.equal(parsePlayerProfile({ activity: null })?.activity, null);
  });

  it('round-trips the editable details', () => {
    const d = parseProfileDetails({ bio: '  hi  ', in_game_rank: 'legend', languages: ['en'], play_times: ['morning'], showcased_achievement_ids: ['a', 'b', 'c', 'd'] });
    assert.equal(d.showcasedAchievementIds.length, 3);
    assert.deepEqual(detailsRow({ ...d, bio: '   ' }).bio, null);
    assert.equal(validateDetails({ ...d, bio: 'x'.repeat(161) }), 'bio_long');
    assert.equal(validateDetails(d), null);
  });

  it('toggles with a maximum', () => {
    assert.deepEqual(toggleIn(['a'], 'a', 3), []);
    assert.deepEqual(toggleIn(['a', 'b', 'c'], 'd', 3), ['a', 'b', 'c']);
    assert.deepEqual(toggleIn(['a'], 'b', 3), ['a', 'b']);
  });

  it('maps every rank to its own badge artwork', () => {
    assert.equal(rankBadgeKey('epic'), 'epic');
    assert.equal(rankBadgeKey('warrior'), 'warrior');
    assert.equal(rankBadgeKey('mythical_honor'), 'mythical_honor');
    assert.equal(rankBadgeKey('mythical_immortal'), 'mythical_immortal');
    assert.equal(rankBadgeKey('elite'), null);
    assert.equal(rankBadgeKey(null), null);
  });
});
