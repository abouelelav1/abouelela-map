import { communitySampleSchema, type CommunityPost, type LiveStream, type YouTubeGuide } from '@abouelela/shared';
import raw from '@abouelela/shared/seed/sample-community.json';
import * as Updates from 'expo-updates';

/**
 * Sample content shows how the hub looks until real content exists. It is always labelled, and the
 * store version never shows it.
 */
export const samplesAllowed = Updates.channel !== 'production';

const parsed = communitySampleSchema.parse(raw);
export const samplePosts: CommunityPost[] = parsed.posts;
export const sampleGuides: YouTubeGuide[] = parsed.guides;
export const sampleStreams: LiveStream[] = parsed.streams.map((s) => ({ ...s, viewersAt: null, liveUntil: '2100-01-01T00:00:00Z' }));
export const isSample = (id: string) => id.startsWith('sample-');
