import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getMissionProgressPercent,
  getMissionState,
  mapMissionError,
  sortMissionsForDisplay,
  summarizeMissionXp,
  type MissionWithProgress,
} from '../rules';

const baseMission = (over: Partial<MissionWithProgress>): MissionWithProgress => ({
  id: 'm1',
  slug: 'test',
  title: { ar: 'مهمة', en: 'Mission' },
  description: null,
  cadence: 'daily',
  eventKey: 'daily_login',
  targetCount: 2,
  xpReward: 50,
  coinsReward: 0,
  progress: 0,
  completedAt: null,
  claimedAt: null,
  ...over,
});

describe('mobile XP missions domain', () => {
  it('computes state, progress percentage and XP summary accurately', () => {
    const items: MissionWithProgress[] = [
      baseMission({ id: 'claimed', progress: 2, completedAt: '2026-12-16T10:00:00Z', claimedAt: '2026-12-16T10:05:00Z', xpReward: 100 }),
      baseMission({ id: 'open', progress: 1, xpReward: 40 }),
      baseMission({ id: 'ready', progress: 2, completedAt: '2026-12-16T10:00:00Z', xpReward: 75 }),
    ];

    assert.equal(getMissionState(items[0]!), 'claimed');
    assert.equal(getMissionState(items[1]!), 'in_progress');
    assert.equal(getMissionState(items[2]!), 'claimable');
    assert.equal(getMissionProgressPercent(1, 2), 50);
    assert.equal(getMissionProgressPercent(5, 2), 100);

    const sorted = sortMissionsForDisplay(items);
    assert.deepEqual(sorted.map((x) => x.id), ['ready', 'open', 'claimed']);
    assert.deepEqual(summarizeMissionXp(items), {
      claimedXp: 100,
      claimableCount: 1,
      completedCount: 2,
    });
  });

  it('maps RPC errors to clean codes', () => {
    assert.equal(mapMissionError({ message: 'reward already claimed' }), 'already_claimed');
    assert.equal(mapMissionError({ message: 'mission is not completed yet' }), 'not_completed');
    assert.equal(mapMissionError({ message: 'sign in required' }), 'signed_out');
  });
});
