import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { challengeError, parseChallenge, sharesOf, stageOf } from '../challenge';

const row = { id: 'c1', question: 'مين هيكسب؟', options: ['إحنا', 'هما'], coins: 20, status: 'open', seconds_left: 60, my_choice: null, correct: null, winners: null, counts: null };
const stage = (change: Partial<typeof row> | Record<string, unknown>, left = 60) => stageOf(parseChallenge([{ ...row, ...change }])!, left);

describe('live challenge', () => {
  it('is nothing when there is none', () => {
    assert.equal(parseChallenge([]), null);
    assert.equal(parseChallenge(null), null);
  });
  it('knows what to show at each moment', () => {
    assert.equal(stage({}), 'answer');
    assert.equal(stage({}, 0), 'closed');
    assert.equal(stage({ my_choice: 1 }, 0), 'waiting');
    assert.equal(stage({ status: 'settled', correct: 1, my_choice: 1 }), 'won');
    assert.equal(stage({ status: 'settled', correct: 2, my_choice: 1 }), 'lost');
    assert.equal(stage({ status: 'settled', correct: 2 }), 'ended');
    assert.equal(stage({ status: 'cancelled', my_choice: 1 }), 'cancelled');
  });
  it('shows shares only when there are answers', () => {
    assert.deepEqual(sharesOf([3, 1]), [75, 25]);
    assert.equal(sharesOf([0, 0]), null);
    assert.equal(sharesOf(null), null);
  });
  it('reads the reason of a refusal', () => {
    assert.equal(challengeError({ message: 'x', hint: 'answered' }), 'answered');
    assert.equal(challengeError({ message: 'Network request failed' }), 'offline');
    assert.equal(challengeError(null), 'unknown');
  });
});
