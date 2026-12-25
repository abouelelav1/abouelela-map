/** Community hub forms. Pure validation shared by the admin actions and tests; limits match migration 046. */
import { gameVersionIdSchema, parseDuration, parseYoutubeId, platformOf, slugSchema, type StreamPlatform } from '@abouelela/shared';

export const SECTIONS = ['posts', 'streams', 'guides'] as const;
export type Section = (typeof SECTIONS)[number];
export const parseSection = (v: unknown): Section => SECTIONS.find((s) => s === v) ?? 'posts';

export const POST_FILTERS = ['pending', 'approved', 'rejected', 'removed'] as const;
export type PostStatus = (typeof POST_FILTERS)[number];
export const parsePostStatus = (v: unknown): PostStatus => POST_FILTERS.find((s) => s === v) ?? 'pending';

type Result<T, E> = { ok: true; data: T } | { ok: false; error: E };
const bad = <E>(error: E) => ({ ok: false as const, error });

export const LIVE_HOURS_MAX = 24;
export interface StreamRow {
  creator_name: string;
  platform: StreamPlatform;
  stream_url: string;
  avatar_url: string | null;
  title: string | null;
  viewer_count: number | null;
  viewers_at: string | null;
  sort_order: number;
  /** Left out when an edit does not touch the time. */
  live_until?: string;
}
export type StreamError = 'bad_name' | 'bad_link' | 'bad_avatar' | 'bad_title' | 'bad_viewers' | 'bad_hours' | 'bad_order';

const order = (raw: string) => (/^\d{1,5}$/.test(raw.trim()) && Number(raw) <= 10_000 ? Number(raw) : null);

/** `hours`: 0 ends the stream, empty keeps the current end. */
export function validateStream(input: { name: string; url: string; avatar: string; title: string; viewers: string; hours: string; sortOrder: string }, now: number): Result<StreamRow, StreamError> {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 40) return bad('bad_name');
  const url = input.url.trim();
  const platform = platformOf(url);
  if (!platform || url.length > 500) return bad('bad_link');
  const avatar = input.avatar.trim();
  if (avatar && (!/^https:\/\/\S+$/.test(avatar) || avatar.length > 500 || !URL.canParse(avatar))) return bad('bad_avatar');
  const title = input.title.trim();
  if (title.length > 120) return bad('bad_title');
  const viewers = input.viewers.trim();
  if (viewers && !/^\d{1,8}$/.test(viewers)) return bad('bad_viewers');
  const hours = input.hours.trim();
  if (hours && (!/^\d{1,2}(\.\d)?$/.test(hours) || Number(hours) > LIVE_HOURS_MAX)) return bad('bad_hours');
  const sort = order(input.sortOrder);
  if (sort === null) return bad('bad_order');
  return {
    ok: true,
    data: {
      creator_name: name, platform, stream_url: url, avatar_url: avatar || null, title: title || null,
      viewer_count: viewers ? Number(viewers) : null, viewers_at: viewers ? new Date(now).toISOString() : null, sort_order: sort,
      ...(hours ? { live_until: new Date(now + Number(hours) * 3_600_000).toISOString() } : {}),
    },
  };
}

export interface GuideRow {
  video_id: string;
  title: string;
  channel_name: string;
  hero_id: string | null;
  patch: string | null;
  duration_seconds: number | null;
  sort_order: number;
}
export type GuideError = 'bad_video' | 'bad_guide_title' | 'bad_channel' | 'bad_hero' | 'bad_patch' | 'bad_duration' | 'bad_order';

export function validateGuide(input: { video: string; title: string; channel: string; hero: string; patch: string; duration: string; sortOrder: string }, heroes: ReadonlySet<string>): Result<GuideRow, GuideError> {
  const videoId = parseYoutubeId(input.video);
  if (!videoId) return bad('bad_video');
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) return bad('bad_guide_title');
  const channel = input.channel.trim();
  if (channel.length < 2 || channel.length > 60) return bad('bad_channel');
  const hero = input.hero.trim().toLowerCase();
  if (hero && (!slugSchema.safeParse(hero).success || (heroes.size > 0 && !heroes.has(hero)))) return bad('bad_hero');
  const patch = input.patch.trim();
  if (patch && !gameVersionIdSchema.safeParse(patch).success) return bad('bad_patch');
  const duration = input.duration.trim() ? parseDuration(input.duration) : null;
  if (input.duration.trim() && (duration === null || duration < 1 || duration > 86_400)) return bad('bad_duration');
  const sort = order(input.sortOrder);
  if (sort === null) return bad('bad_order');
  return { ok: true, data: { video_id: videoId, title, channel_name: channel, hero_id: hero || null, patch: patch || null, duration_seconds: duration, sort_order: sort } };
}

export type Review = { status: 'approved' | 'rejected' | 'removed'; note: string | null };
export function parseReview(status: string, note: string): Result<Review, 'bad_note' | 'bad_decision'> {
  if (status === 'approved') return { ok: true, data: { status, note: null } };
  if (status !== 'rejected' && status !== 'removed') return bad('bad_decision');
  const text = note.trim();
  return text.length < 3 || text.length > 200 ? bad('bad_note') : { ok: true, data: { status, note: text } };
}
