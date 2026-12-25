import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { communitySampleSchema, formatCount, formatDuration, parseDuration, parseYoutubeId, platformOf } from '../community';

describe('community helpers', () => {
  it('reads the video id from every usual link', () => {
    for (const url of ['k5mY3ypwybQ', 'https://www.youtube.com/watch?v=k5mY3ypwybQ&t=5s', 'https://youtu.be/k5mY3ypwybQ?si=x', 'https://youtube.com/shorts/k5mY3ypwybQ', 'https://m.youtube.com/watch?app=desktop&v=k5mY3ypwybQ'])
      assert.equal(parseYoutubeId(url), 'k5mY3ypwybQ', url);
    for (const url of ['', 'https://evil.example/watch?v=k5mY3ypwybQ', 'http://youtube.com/watch?v=k5mY3ypwybQ', 'https://youtube.com/@channel']) assert.equal(parseYoutubeId(url), null, url);
  });
  it('knows the platform and refuses look-alikes', () => {
    assert.equal(platformOf('https://www.tiktok.com/@a/live'), 'tiktok');
    assert.equal(platformOf('https://twitch.tv.evil.example/a'), null);
    assert.equal(platformOf('https://eviltwitch.tv/a'), null);
    assert.equal(platformOf('javascript:alert(1)'), null);
  });
  it('writes counts and durations', () => {
    assert.deepEqual([0, 999, 1000, 14_290, 999_999, 2_500_000].map(formatCount), ['0', '999', '1K', '14.2K', '999.9K', '2.5M']);
    assert.deepEqual([765, 3725, 5].map(formatDuration), ['12:45', '1:02:05', '0:05']);
    assert.deepEqual(['12:45', '1:02:05', '0:05', '12', '1:75'].map(parseDuration), [765, 3725, 5, null, null]);
  });
  it('the sample data is valid and claims no numbers', () => {
    const data = communitySampleSchema.parse(JSON.parse(readFileSync(new URL('../../seed/sample-community.json', import.meta.url), 'utf8')));
    for (const p of data.posts) assert.equal(p.likes + p.comments + p.shares + p.views, 0);
    for (const s of data.streams) assert.equal(s.viewerCount, null);
  });
});
