import type { YouTubeGuide } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildPostPath, canSendPost, freshViewers, guidesPerHero, imageExtension, mapCommunityError, parseMyPosts, parsePosts, sortGuides, splitHashtags, timeAgo } from '../rules';

const row = { id: 'p1', kind: 'comic', body: 'x', image_path: 'u/post-a.jpg', image_width: 800, image_height: 600, published_at: '2026-12-25T00:00:00Z', author_name: 'A', author_number: null, author_avatar: null, author_role: 'player', mine: false, liked: false, likes: 1, comments: 0, shares: 0, views: 3 };
const guide = (id: string, patch: string | null, heroId: string | null = 'argus'): YouTubeGuide => ({ id, videoId: 'k5mY3ypwybQ', title: 'abc', channelName: 'ab', heroId, patch, durationSeconds: null });

describe('community rules', () => {
  it('reads posts, skips broken rows and keeps unknown roles as players', () => {
    const posts = parsePosts([row, { ...row, id: 'p2', author_role: 'future' }, { ...row, id: 'p3', image_width: null }, null]);
    assert.deepEqual(posts.map((p) => [p.id, p.author.role]), [['p1', 'player'], ['p2', 'player']]);
    assert.deepEqual(parsePosts(null), []);
  });
  it('hides an old viewer number', () => {
    const now = Date.parse('2026-12-25T10:00:00Z');
    assert.equal(freshViewers({ viewerCount: 500, viewersAt: '2026-12-25T09:45:00Z' }, now), 500);
    assert.equal(freshViewers({ viewerCount: 500, viewersAt: '2026-12-25T09:00:00Z' }, now), null);
    assert.equal(freshViewers({ viewerCount: null, viewersAt: null }, now), null);
  });
  it('puts current-patch videos first and counts them per hero', () => {
    const list = [guide('old', '2.2.10'), guide('new', '2.2.38'), guide('none', null, null)];
    assert.deepEqual(sortGuides(list, '2.2.38').map((g) => g.id), ['new', 'old', 'none']);
    assert.deepEqual(sortGuides(list, null).map((g) => g.id), ['old', 'new', 'none']);
    assert.deepEqual([...guidesPerHero(list)], [['argus', 2]]);
  });
  it('colours Arabic and English hashtags', () => {
    assert.deepEqual(splitHashtags('هههه #MOBA #كوميكس').filter((p) => p.tag).map((p) => p.text), ['#MOBA', '#كوميكس']);
  });
  it('writes the age of a post', () => {
    const now = Date.parse('2026-12-25T10:00:00Z');
    assert.equal(timeAgo('2026-12-25T08:00:00Z', now, true), 'من ساعتين');
    assert.equal(timeAgo('2026-12-25T09:55:00Z', now, true), 'من 5 دقايق');
    assert.equal(timeAgo('2026-12-13T10:00:00Z', now, true), 'من 12 يوم');
    assert.equal(timeAgo('2026-12-25T08:00:00Z', now, false), '2h ago');
  });
  it('builds paths the database accepts', () => {
    const path = buildPostPath('00000000-0000-4000-8000-000000000001', 'ABCDEF12-3456-4789-8abc-def012345678', 'jpg');
    assert.match(path, /^00000000-0000-4000-8000-000000000001\/post-[a-z0-9]{12,40}\.(jpg|png|webp)$/);
    assert.equal(imageExtension('image/heic'), null);
    assert.equal(imageExtension('image/PNG'), 'png');
  });
  it('maps server errors', () => {
    assert.equal(mapCommunityError('daily posting limit'), 'limit');
    assert.equal(mapCommunityError('posting muted'), 'muted');
    assert.equal(mapCommunityError('weird'), 'unknown');
  });
});

describe('general posts', () => {
  it('reads a post with no picture, and still reads old comics', () => {
    const [text] = parsePosts([{ ...row, kind: 'post', image_path: null, image_width: null, image_height: null }]);
    assert.deepEqual([text?.kind, text?.imagePath], ['post', null]);
    assert.equal(parsePosts([row])[0]?.kind, 'comic');
    assert.equal(parseMyPosts([{ id: 'a', body: 'x', image_path: null, status: 'pending', created_at: '2026-12-25T00:00:00Z' }])[0]?.imagePath, null);
  });

  it('sends words, a picture, or both, but not nothing', () => {
    assert.deepEqual([canSendPost('  ', false), canSendPost('أه', false), canSendPost('رأيكم؟', false), canSendPost('', true)], [false, false, true, true]);
  });
});
