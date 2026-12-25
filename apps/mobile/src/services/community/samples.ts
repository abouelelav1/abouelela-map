import { communitySampleSchema, type CommunityPost, type LiveStream, type YouTubeGuide } from '@abouelela/shared';
import raw from '@abouelela/shared/seed/sample-community.json';

/** Labelled samples for working on the hub's look. Installed versions show real content only. */
export const samplesAllowed = __DEV__;

const parsed = communitySampleSchema.parse(raw);
export const samplePosts: CommunityPost[] = parsed.posts;
export const sampleGuides: YouTubeGuide[] = parsed.guides;
export const sampleStreams: LiveStream[] = parsed.streams.map((s) => ({ ...s, viewersAt: null, liveUntil: '2100-01-01T00:00:00Z' }));
export const isSample = (id: string) => id.startsWith('sample-');
