import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { gameClock, lessonUrl, parseLessons } from '../lessons';

const row = { id: 'a-1', title: 'Final, game 7', video_id: '2Ooucch8-e8', at_second: 20395, game_clock: 129, kind: 'objective', what: 'w', why: 'y', lesson: 'l', heroes: ['paquito'] };

describe('lessons from matches', () => {
  it('reads a lesson and opens its moment', () => {
    const [l] = parseLessons([row]);
    assert.ok(l && l.kind === 'objective' && l.heroIds[0] === 'paquito' && gameClock(l.clock) === '2:09');
    assert.equal(lessonUrl(l), 'https://www.youtube.com/watch?v=2Ooucch8-e8&t=20395s');
  });
  it('drops rows that cannot be shown', () => {
    assert.equal(parseLessons([{ ...row, lesson: '' }, { ...row, video_id: 'https://x' }]).length, 0);
    assert.deepEqual(parseLessons(null), []);
    assert.equal(parseLessons([{ ...row, kind: 'new', heroes: null }])[0]?.kind, 'fight');
  });
});
