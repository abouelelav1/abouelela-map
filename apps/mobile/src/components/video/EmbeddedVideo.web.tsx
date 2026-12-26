import type { Playable } from '@/domain/video/embed';

/** The same on the web build, which has no native web view. */
export function EmbeddedVideo({ video, title }: { video: Playable; title: string; onFail: () => void }) {
  return <iframe src={video.uri} title={title} allow="autoplay; encrypted-media; fullscreen" referrerPolicy="strict-origin-when-cross-origin" style={{ border: 0, width: '100%', height: '100%', backgroundColor: '#000' }} />;
}
