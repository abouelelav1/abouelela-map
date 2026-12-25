/** Moving skins (`liveVideoUrl` on a skin). */

export type LiveKind = 'animated' | 'video';

/**
 * What a moving skin's link is. This version of the app plays animated pictures (WebP, GIF, AVIF); a real
 * video needs a native player that the installed APK does not have, so it falls back to the still skin.
 */
export function liveKind(url: string | null | undefined): LiveKind | null {
  if (!url) return null;
  const path = url.split(/[?#]/)[0]!.toLowerCase();
  if (/\.(webp|gif|avif)$/.test(path)) return 'animated';
  return /\.(mp4|webm|mov|m4v|m3u8)$/.test(path) ? 'video' : null;
}

/** The link this version can play, or null for the still picture. */
export const playableLive = (url: string | null | undefined): string | null => (liveKind(url) === 'animated' ? url! : null);
