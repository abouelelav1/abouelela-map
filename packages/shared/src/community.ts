import { z } from 'zod';

import { gameVersionIdSchema, slugSchema } from './schemas';

/**
 * Community hub: players' posts, live streams and YouTube guides. The limits match migrations 046 and 056,
 * and the app, the admin dashboard and the sample data all use these schemas.
 */
/** Players send 'post'. Comics and memes are from before posts were general; they stay readable. */
export const POST_KINDS = ['post', 'comic', 'meme'] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const COMMUNITY_ROLES = ['player', 'creator', 'pro', 'coach', 'staff'] as const;
export type CommunityRole = (typeof COMMUNITY_ROLES)[number];
export const COMMUNITY_ROLE_LABELS: Record<CommunityRole, { ar: string; en: string }> = {
  player: { ar: 'لاعب', en: 'Player' },
  creator: { ar: 'صانع محتوى', en: 'Creator' },
  pro: { ar: 'لاعب محترف', en: 'Pro player' },
  coach: { ar: 'مدرب', en: 'Coach' },
  staff: { ar: 'فريق MOBA PRO', en: 'MOBA PRO team' },
};

export const STREAM_PLATFORMS = ['youtube', 'tiktok', 'twitch', 'facebook', 'kick'] as const;
export type StreamPlatform = (typeof STREAM_PLATFORMS)[number];
export const PLATFORM_LABELS: Record<StreamPlatform, string> = { youtube: 'YouTube', tiktok: 'TikTok', twitch: 'Twitch', facebook: 'Facebook', kick: 'Kick' };
const PLATFORM_HOSTS: Record<StreamPlatform, readonly string[]> = {
  youtube: ['youtube.com', 'youtu.be'],
  tiktok: ['tiktok.com'],
  twitch: ['twitch.tv'],
  facebook: ['facebook.com', 'fb.watch'],
  kick: ['kick.com'],
};

export const POST_BODY_MAX = 1000;
/** A post without a picture needs at least this many characters. */
export const POST_BODY_MIN = 3;
export const COMMENT_MAX = 300;
export const COMMUNITY_MEDIA_BUCKET = 'community-media';
export const COMMUNITY_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** The platform of an https link to a known streaming site; null for anything else. */
export function platformOf(url: string): StreamPlatform | null {
  const m = /^https:\/\/([a-z0-9.-]+)\/\S+$/i.exec(url.trim());
  const host = m?.[1]?.toLowerCase();
  if (!host) return null;
  return STREAM_PLATFORMS.find((p) => PLATFORM_HOSTS[p].some((h) => host === h || host.endsWith(`.${h}`))) ?? null;
}

/** Accepts a video id or any usual YouTube link (watch, youtu.be, shorts, live, embed). */
export function parseYoutubeId(input: string): string | null {
  const text = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
  if (platformOf(text) !== 'youtube') return null;
  const m = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(text);
  return m?.[1] ?? null;
}

export const youtubeWatchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;
export const youtubeThumbUrl = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
export const youtubeSearchUrl = (query: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

const count = z.number().int().min(0);
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'must be a date');

export const communityPostSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(POST_KINDS),
  body: z.string().max(POST_BODY_MAX),
  /** Storage path in `community-media`; samples use a key of the bundled pictures. */
  imagePath: z.string().min(1).nullable(),
  imageWidth: z.number().int().min(50).max(12000).nullable(),
  imageHeight: z.number().int().min(50).max(12000).nullable(),
  publishedAt: isoDate,
  author: z.object({
    name: z.string().min(1),
    /** Null when the player's card is private. */
    playerNumber: z.number().int().positive().nullable(),
    avatarPath: z.string().nullable(),
    role: z.enum(COMMUNITY_ROLES).catch('player'),
  }),
  mine: z.boolean(),
  liked: z.boolean(),
  likes: count,
  comments: count,
  shares: count,
  views: count,
})
  // A picture without its size cannot be laid out.
  .refine((p) => (p.imagePath === null) === (p.imageWidth === null) && (p.imagePath === null) === (p.imageHeight === null), 'a picture needs its size');
export type CommunityPost = z.infer<typeof communityPostSchema>;

export const liveStreamSchema = z.object({
  id: z.string().min(1),
  creatorName: z.string().trim().min(2).max(40),
  avatarUrl: z.url({ protocol: /^https$/ }).max(500).nullable(),
  platform: z.enum(STREAM_PLATFORMS),
  streamUrl: z.string().max(500).refine((v) => platformOf(v) !== null, 'must be an https link to a known platform'),
  title: z.string().max(120).nullable(),
  viewerCount: count.nullable(),
  /** When the number was read; the app hides an old one. */
  viewersAt: isoDate.nullable(),
  liveUntil: isoDate,
});
export type LiveStream = z.infer<typeof liveStreamSchema>;

export const youtubeGuideSchema = z.object({
  id: z.string().min(1),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  title: z.string().trim().min(3).max(140),
  channelName: z.string().trim().min(2).max(60),
  heroId: slugSchema.nullable(),
  /** Null when the video does not say which patch it was made for. */
  patch: gameVersionIdSchema.nullable(),
  durationSeconds: z.number().int().min(1).max(86400).nullable(),
});
export type YouTubeGuide = z.infer<typeof youtubeGuideSchema>;

export const communitySampleSchema = z.object({
  posts: z.array(communityPostSchema),
  streams: z.array(liveStreamSchema.omit({ liveUntil: true, viewersAt: true })),
  guides: z.array(youtubeGuideSchema),
});

/** 950 → "950", 14200 → "14.2K", 2500000 → "2.5M". Never rounds up past the real number. */
export function formatCount(n: number): string {
  const short = (v: number, unit: string) => `${(Math.floor(v * 10) / 10).toString()}${unit}`;
  if (n >= 1_000_000) return short(n / 1_000_000, 'M');
  if (n >= 1_000) return short(n / 1_000, 'K');
  return String(n);
}

/** 765 → "12:45", 3725 → "1:02:05". */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const two = (v: number) => String(v).padStart(2, '0');
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}:${two(m)}:${two(seconds % 60)}` : `${m}:${two(seconds % 60)}`;
}

/** "12:45" or "1:02:05" → seconds; null when it is not a duration. */
export function parseDuration(text: string): number | null {
  if (!/^\d{1,3}(:[0-5]\d){1,2}$/.test(text.trim())) return null;
  return text.trim().split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}
