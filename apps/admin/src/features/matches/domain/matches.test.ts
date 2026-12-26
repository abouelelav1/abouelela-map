import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseTime, readDraft, readVideoIds, showTime, validateMatch } from './matches';

const good = { video: 'https://www.youtube.com/watch?v=2Ooucch8-e8', title: 'Final', draftStart: '1:00', gameStart: '9:30', gameEnd: '31:00', source: '' };
const code = (change: Partial<typeof good>) => {
  const r = validateMatch({ ...good, ...change });
  return r.ok ? 'ok' : r.error;
};

describe('match videos', () => {
  it('finds each link once in a pasted text', () => {
    assert.deepEqual(readVideoIds('الأول https://www.youtube.com/watch?v=2Ooucch8-e8&t=5s\nhttps://youtu.be/abcdefghijk , https://youtu.be/2Ooucch8-e8 abcdefghijk https://x.com/watch?v=aaaaaaaaaaa'), ['2Ooucch8-e8', 'abcdefghijk']);
  });
  it('reads times the way people write them', () => {
    assert.deepEqual(['1:02:30', '12:05', '45', '125:00', '1:75:00', '5:99', 'x', ''].map(parseTime), [3750, 725, 2700, 7500, null, null, null, null]);
    assert.deepEqual([3750, 725].map(showTime), ['1:02:30', '12:05']);
  });
  it('accepts a good game and says what is wrong with another', () => {
    assert.equal(code({}), 'ok');
    assert.equal(code({ video: 'https://example.com/watch?v=2Ooucch8-e8' }), 'bad_video');
    assert.equal(code({ gameStart: '0:30' }), 'bad_order');
    assert.equal(code({ gameStart: '40:00', gameEnd: '60:00' }), 'bad_draft_length');
    assert.equal(code({ gameEnd: '1:20:00' }), 'bad_game_length');
    assert.equal(code({ source: 'http://a.b' }), 'bad_source');
  });
  it('checks the corrected draft again', () => {
    const heroes = 'abcdefghij'.split('').map((s) => ({ slug: s, name: s.toUpperCase() }));
    const form: Record<string, string> = {};
    heroes.forEach((h, i) => (form[`${i < 5 ? 'blue' : 'red'}.pick.${i % 5}`] = h.slug));
    const read = (more: Record<string, string> = {}) => readDraft((f) => ({ ...form, ...more })[f] ?? '', heroes, []);
    assert.deepEqual(read().problems, []);
    assert.deepEqual(read({ 'red.pick.0': 'a' }).problems, ['hero_twice']);
    assert.deepEqual(read({ 'red.pick.0': '' }).problems, ['unknown_hero']);
  });
});
