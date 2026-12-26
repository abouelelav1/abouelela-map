import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { playableStream, staysInside, youtubeClip } from '../embed';

describe('videos inside the app', () => {
  it('plays only the part of the lesson', () => assert.match(youtubeClip('2Ooucch8-e8', 20395, 35).uri, /embed\/2Ooucch8-e8\?.*start=20395&end=20430$/));
  it('knows which streams it can play', () => {
    assert.match(playableStream('https://www.youtube.com/live/2Ooucch8-e8?x=1')!.uri, /embed\/2Ooucch8-e8/);
    assert.equal(playableStream('https://www.tiktok.com/@abo.elela?lang=ar')!.uri, 'https://www.tiktok.com/@abo.elela/live');
    assert.equal(playableStream('https://vm.tiktok.com/ZMabc/')!.uri, 'https://vm.tiktok.com/ZMabc/');
    assert.equal(playableStream('https://www.twitch.tv/x'), null);
    assert.equal(playableStream('https://www.youtube.com/@channel'), null);
  });
  it('does not leave for another app or site', () => {
    const { hosts } = playableStream('https://www.tiktok.com/@abo/live')!;
    assert.deepEqual(['https://www.tiktok.com/@abo/live', 'about:blank'].map((u) => staysInside(u, hosts)), [true, true]);
    assert.deepEqual(['snssdk1233://live', 'intent://x#Intent;end', 'market://details?id=x', 'https://play.google.com/x', 'https://eviltiktok.com/', 'http://www.tiktok.com/', 'https://a.com/?u=https://tiktok.com/'].map((u) => staysInside(u, hosts)), Array(7).fill(false));
  });
});
