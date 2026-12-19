import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { achievementProgress, formatPlayerNumber, levelFromXp, myRank, parsePlayerNumber, sortAchievements, type Achievement } from '../rules';

const ach = (slug: string, earnedAt: string | null, sortOrder: number): Achievement => ({
  id: slug, slug, title: { ar: slug, en: slug }, description: null, category: 'general', coinsReward: 0, xpReward: 0, sortOrder, earnedAt,
});

describe('progression rules', () => {
  it('formats and parses player numbers', () => {
    assert.equal(formatPlayerNumber(10001), '#10001');
    assert.equal(parsePlayerNumber('#10001'), 10001);
    assert.equal(parsePlayerNumber('١٠٠٠٢'), 10002);
    assert.equal(parsePlayerNumber('12'), null);
    assert.equal(parsePlayerNumber('abc'), null);
  });

  it('levels match the database rule', () => {
    assert.equal(levelFromXp(0), 1);
    assert.equal(levelFromXp(499), 1);
    assert.equal(levelFromXp(500), 2);
    assert.equal(levelFromXp(10_000_000), 100);
  });

  it('sorts earned achievements first', () => {
    const sorted = sortAchievements([ach('locked-b', null, 20), ach('old', '2026-12-01T00:00:00Z', 50), ach('locked-a', null, 10), ach('new', '2026-12-18T00:00:00Z', 90)]);
    assert.deepEqual(sorted.map((a) => a.slug), ['new', 'old', 'locked-a', 'locked-b']);
    assert.deepEqual(achievementProgress(sorted), { earned: 2, total: 4, ratio: 0.5 });
  });

  it('finds my rank', () => {
    const board = [{ rank: 1, playerNumber: 10005, displayName: 'A', countryCode: 'EG', level: 3, xp: 1200 }];
    assert.equal(myRank(board, 10005), 1);
    assert.equal(myRank(board, 10006), null);
    assert.equal(myRank(board, null), null);
  });
});
