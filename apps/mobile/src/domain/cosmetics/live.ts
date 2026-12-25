/** Moving skins (`liveVideoUrl` on a skin). */

export type LiveKind = 'animated' | 'video';

/** What a moving skin's link is: an animated picture, or a video for the native player (app 1.2.0 and later). */
export function liveKind(url: string | null | undefined): LiveKind | null {
  if (!url) return null;
  const path = url.split(/[?#]/)[0]!.toLowerCase();
  if (/\.(webp|gif|avif)$/.test(path)) return 'animated';
  return /\.(mp4|webm|mov|m4v)$/.test(path) ? 'video' : null;
}

/** The link the app can play, or null for the still picture. */
export const playableLive = (url: string | null | undefined): string | null => (liveKind(url) === null ? null : url!);

/** Marks a video the owner picked from his phone: such an address often has no file ending to tell it by. */
export const TRIAL_VIDEO = 'trial-video:';
