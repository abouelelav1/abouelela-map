import { parseYoutubeId, platformOf } from '@abouelela/shared';

/**
 * Pages that play inside the app. YouTube has an official player; TikTok has one for posts but not for LIVE,
 * so a LIVE opens as TikTok's own web page. Other platforms open outside. Pure.
 */
export interface Playable {
  uri: string;
  /** Height for each unit of width; null fills the screen. */
  ratio: number | null;
  /** The site's own hosts; anything else is not opened inside the app. */
  hosts: readonly string[];
}

const YOUTUBE_HOSTS = ['youtube.com', 'youtube-nocookie.com', 'google.com', 'gstatic.com', 'doubleclick.net'] as const;
const TIKTOK_HOSTS = ['tiktok.com', 'tiktokv.com', 'tiktokcdn.com'] as const;

export function youtubeClip(videoId: string, from: number, seconds: number): Playable {
  return { uri: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&start=${from}&end=${from + seconds}`, ratio: 9 / 16, hosts: YOUTUBE_HOSTS };
}

export function playableStream(url: string): Playable | null {
  const id = parseYoutubeId(url);
  if (id) return { uri: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0`, ratio: 9 / 16, hosts: YOUTUBE_HOSTS };
  if (platformOf(url) !== 'tiktok') return null;
  // vm.tiktok.com and /t/ links are short forms that lead to the same page.
  const user = /tiktok\.com\/(@[\w.]{2,24})/i.exec(url)?.[1];
  return { uri: user ? `https://www.tiktok.com/${user}/live` : url, ratio: null, hosts: TIKTOK_HOSTS };
}

/** Lets the page load itself, and stops jumps to an app store, another app or another site. */
export function staysInside(url: string, hosts: readonly string[]): boolean {
  if (url === 'about:blank' || url.startsWith('about:srcdoc')) return true;
  const host = /^https:\/\/([a-z0-9.-]+)(?:[/?#:]|$)/i.exec(url)?.[1]?.toLowerCase();
  return host !== undefined && hosts.some((h) => host === h || host.endsWith(`.${h}`));
}
