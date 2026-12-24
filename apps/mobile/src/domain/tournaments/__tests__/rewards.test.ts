import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { championLabel, parseRewards, parseSponsor, resultShareMessage, rewardText } from '../rewards';
import type { TournamentDetail } from '../rules';

const detail = {
  tournament: { status: 'completed', winnerRegistrationId: 'r1', title: { ar: 'كأس القاهرة', en: 'Cairo Cup' } },
  participants: [{ registrationId: 'r1', label: 'Karim' }, { registrationId: 'r2', label: 'Omar' }],
  matches: [
    { round: 1, stage: 'playoff', status: 'completed', participantA: 'r1', participantB: null, scoreA: 1, scoreB: 0 },
    { round: 2, stage: 'playoff', status: 'completed', participantA: 'r2', participantB: 'r1', scoreA: 1, scoreB: 2 },
    { round: 9, stage: 'group', status: 'completed', participantA: 'r2', participantB: 'r1', scoreA: 2, scoreB: 0 },
  ],
} as unknown as TournamentDetail;

describe('tournament rewards', () => {
  it('reads rewards in order and skips broken rows', () => {
    assert.deepEqual(parseRewards([{ place: 2, coins: 100, xp: 0 }, { place: 1, coins: '300', xp: 500 }, { place: 4, coins: 9 }, { place: 3, coins: 0, xp: 0 }]), [
      { place: 1, coins: 300, xp: 500 },
      { place: 2, coins: 100, xp: 0 },
    ]);
    assert.deepEqual(parseRewards(null), []);
    assert.equal(rewardText({ place: 1, coins: 300, xp: 500 }, true), '300 كوينز + 500 XP');
    assert.equal(rewardText({ place: 3, coins: 0, xp: 50 }, false), '50 XP');
  });

  it('keeps only https sponsor links', () => {
    assert.equal(parseSponsor({ sponsor_name: ' ' }), null);
    assert.deepEqual(parseSponsor({ sponsor_name: 'Store', sponsor_url: 'http://x', sponsor_logo_url: 'https://x/l.png' }), { name: 'Store', url: null, logoUrl: 'https://x/l.png' });
  });

  it('shares the champion and the final, not a group match', () => {
    assert.equal(championLabel(detail), 'Karim');
    assert.equal(resultShareMessage(detail, true), '🏆 Karim بطل كأس القاهرة\nالنهائي: Omar 1 - 2 Karim\nMOBA PRO');
    assert.equal(resultShareMessage({ ...detail, tournament: { ...detail.tournament, status: 'in_progress' } }, false), null);
  });
});
