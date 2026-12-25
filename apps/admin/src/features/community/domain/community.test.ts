import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseReview, validateGuide, validateStream } from './community';

const now = Date.parse('2026-12-25T10:00:00Z');
const stream = { name: 'قناة', url: 'https://www.youtube.com/@a/live', avatar: '', title: '', viewers: '', hours: '2', sortOrder: '100' };
const guide = { video: 'https://youtu.be/k5mY3ypwybQ', title: 'شرح ارجوس', channel: 'قناة', hero: 'Argus', patch: '2.2.38', duration: '12:45', sortOrder: '1' };
const heroes = new Set(['argus']);

describe('admin community domain', () => {
  it('reads the platform from the link and sets the end time', () => {
    const r = validateStream(stream, now);
    assert.ok(r.ok);
    assert.equal(r.data.platform, 'youtube');
    assert.equal(r.data.live_until, '2026-12-25T12:00:00.000Z');
    assert.equal(r.data.viewers_at, null);
  });
  it('stamps the viewer number and keeps the time when hours are empty', () => {
    const r = validateStream({ ...stream, viewers: '1500', hours: '' }, now);
    assert.ok(r.ok);
    assert.equal(r.data.viewers_at, '2026-12-25T10:00:00.000Z');
    assert.equal('live_until' in r.data, false);
  });
  it('refuses bad stream fields', () => {
    const error = (patch: Partial<typeof stream>) => {
      const r = validateStream({ ...stream, ...patch }, now);
      return r.ok ? null : r.error;
    };
    assert.equal(error({ url: 'https://evil.example/youtube.com' }), 'bad_link');
    assert.equal(error({ avatar: 'http://x.com/a.png' }), 'bad_avatar');
    assert.equal(error({ hours: '48' }), 'bad_hours');
    assert.equal(error({ viewers: '-4' }), 'bad_viewers');
  });
  it('accepts a guide and refuses unknown heroes and videos', () => {
    const r = validateGuide(guide, heroes);
    assert.ok(r.ok);
    assert.deepEqual([r.data.video_id, r.data.hero_id, r.data.duration_seconds], ['k5mY3ypwybQ', 'argus', 765]);
    const error = (patch: Partial<typeof guide>) => {
      const x = validateGuide({ ...guide, ...patch }, heroes);
      return x.ok ? null : x.error;
    };
    assert.equal(error({ hero: 'argos' }), 'bad_hero');
    assert.equal(error({ video: 'https://vimeo.com/1' }), 'bad_video');
    assert.equal(error({ duration: '12m' }), 'bad_duration');
    assert.equal(error({ hero: '', patch: '', duration: '' }), null);
  });
  it('needs a reason to refuse a post', () => {
    assert.equal(parseReview('approved', '').ok, true);
    assert.equal(parseReview('rejected', ' ').ok, false);
    assert.equal(parseReview('pending', 'x').ok, false);
  });
});
