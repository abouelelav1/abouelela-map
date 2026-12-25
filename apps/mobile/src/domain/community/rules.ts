import { POST_BODY_MIN, communityPostSchema, liveStreamSchema, youtubeGuideSchema, type CommunityPost, type CommunityRole, type LiveStream, type YouTubeGuide } from '@abouelela/shared';

export const COMMUNITY_TABS = [
  { key: 'all', ar: 'الكل', en: 'All' },
  { key: 'patch', ar: 'الباتش', en: 'Patch' },
  { key: 'posts', ar: 'المنشورات', en: 'Posts' },
  { key: 'videos', ar: 'شروحات يوتيوب', en: 'YouTube guides' },
  { key: 'live', ar: 'لايفات', en: 'Live' },
  { key: 'heroes', ar: 'أدلة الأبطال', en: 'Hero guides' },
] as const;
export type CommunityTab = (typeof COMMUNITY_TABS)[number]['key'];
export const isCommunityTab = (v: unknown): v is CommunityTab => COMMUNITY_TABS.some((t) => t.key === v);

/** A post can go when it has a picture, or a few words. */
export const canSendPost = (body: string, hasImage: boolean): boolean => hasImage || body.trim().length >= POST_BODY_MIN;

type Row = Record<string, unknown>;
const rows = (data: unknown): Row[] => (Array.isArray(data) ? data.filter((r): r is Row => typeof r === 'object' && r !== null) : []);

/** Database rows → posts. A row the app cannot read is skipped, never shown half-empty. */
export function parsePosts(data: unknown): CommunityPost[] {
  return rows(data).flatMap((r) => {
    const parsed = communityPostSchema.safeParse({
      id: r.id, kind: r.kind, body: r.body, imagePath: r.image_path, imageWidth: r.image_width, imageHeight: r.image_height, publishedAt: r.published_at,
      author: { name: r.author_name, playerNumber: r.author_number, avatarPath: r.author_avatar, role: r.author_role },
      mine: r.mine, liked: r.liked, likes: r.likes, comments: r.comments, shares: r.shares, views: r.views,
    });
    return parsed.success ? [parsed.data] : [];
  });
}

export function parseStreams(data: unknown): LiveStream[] {
  return rows(data).flatMap((r) => {
    const parsed = liveStreamSchema.safeParse({
      id: r.id, creatorName: r.creator_name, avatarUrl: r.avatar_url, platform: r.platform, streamUrl: r.stream_url, title: r.title,
      viewerCount: r.viewer_count, viewersAt: r.viewers_at, liveUntil: r.live_until,
    });
    return parsed.success ? [parsed.data] : [];
  });
}

export function parseGuides(data: unknown): YouTubeGuide[] {
  return rows(data).flatMap((r) => {
    const parsed = youtubeGuideSchema.safeParse({
      id: r.id, videoId: r.video_id, title: r.title, channelName: r.channel_name, heroId: r.hero_id, patch: r.patch, durationSeconds: r.duration_seconds,
    });
    return parsed.success ? [parsed.data] : [];
  });
}

export interface CommunityComment {
  id: string;
  body: string;
  createdAt: string;
  authorName: string;
  authorNumber: number | null;
  authorAvatar: string | null;
  authorRole: CommunityRole;
  mine: boolean;
}

export function parseComments(data: unknown): CommunityComment[] {
  return rows(data).flatMap((r) =>
    typeof r.id === 'string' && typeof r.body === 'string' && typeof r.created_at === 'string'
      ? [{
          id: r.id, body: r.body, createdAt: r.created_at, authorName: String(r.author_name ?? ''),
          authorNumber: typeof r.author_number === 'number' ? r.author_number : null,
          authorAvatar: typeof r.author_avatar === 'string' ? r.author_avatar : null,
          authorRole: (['creator', 'pro', 'coach', 'staff'] as const).find((x) => x === r.author_role) ?? 'player',
          mine: r.mine === true,
        }]
      : [],
  );
}

export type MyPostStatus = 'pending' | 'approved' | 'rejected' | 'removed';
export interface MyPost {
  id: string;
  body: string;
  imagePath: string | null;
  status: MyPostStatus;
  note: string | null;
  createdAt: string;
}
export function parseMyPosts(data: unknown): MyPost[] {
  return rows(data).flatMap((r) => {
    const status = (['pending', 'approved', 'rejected', 'removed'] as const).find((s) => s === r.status);
    return typeof r.id === 'string' && status
      ? [{ id: r.id, body: String(r.body ?? ''), imagePath: typeof r.image_path === 'string' ? r.image_path : null, status, note: typeof r.review_note === 'string' ? r.review_note : null, createdAt: String(r.created_at ?? '') }]
      : [];
  });
}

const VIEWERS_FRESH_MS = 30 * 60_000;
/** A viewer number older than half an hour is no longer true, so it is not shown. */
export function freshViewers(stream: Pick<LiveStream, 'viewerCount' | 'viewersAt'>, now: number): number | null {
  if (stream.viewerCount === null || stream.viewersAt === null) return null;
  return now - Date.parse(stream.viewersAt) <= VIEWERS_FRESH_MS ? stream.viewerCount : null;
}

/** Videos for the current patch first; the admin's order decides the rest. */
export function sortGuides(guides: readonly YouTubeGuide[], currentPatch: string | null): YouTubeGuide[] {
  const isCurrent = (g: YouTubeGuide) => (currentPatch !== null && g.patch === currentPatch ? 0 : 1);
  return guides.map((g, i) => ({ g, i })).sort((a, b) => isCurrent(a.g) - isCurrent(b.g) || a.i - b.i).map(({ g }) => g);
}

export function guidesPerHero(guides: readonly YouTubeGuide[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const g of guides) if (g.heroId) out.set(g.heroId, (out.get(g.heroId) ?? 0) + 1);
  return out;
}

/** Splits "#tag" words from the text so they can be coloured. */
export function splitHashtags(body: string): { text: string; tag: boolean }[] {
  return body.split(/(#[\p{L}\p{N}_]+)/u).filter(Boolean).map((text) => ({ text, tag: /^#[\p{L}\p{N}_]+$/u.test(text) }));
}

const arCount = (n: number, one: string, two: string, few: string, many: string) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`);
export function timeAgo(iso: string, now: number, isAr: boolean): string {
  const min = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (Number.isNaN(min)) return '';
  if (min < 1) return isAr ? 'دلوقتي' : 'now';
  if (min < 60) return isAr ? `من ${arCount(min, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة')}` : `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return isAr ? `من ${arCount(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')}` : `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return isAr ? `من ${arCount(d, 'يوم', 'يومين', 'أيام', 'يوم')}` : `${d}d ago`;
  const m = Math.floor(d / 30);
  return isAr ? `من ${arCount(m, 'شهر', 'شهرين', 'شهور', 'شهر')}` : `${m}mo ago`;
}

/** Card pictures keep their shape, within limits that fit a phone. */
export const cardRatio = (width: number, height: number) => Math.min(3.4, Math.max(0.75, width / height));

const EXT: Record<string, 'jpg' | 'png' | 'webp'> = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
/** Null for a type the server refuses (GIF, HEIC). */
export const imageExtension = (mime: string | null | undefined) => EXT[(mime ?? 'image/jpeg').toLowerCase()] ?? null;
export const contentTypeOf = (ext: 'jpg' | 'png' | 'webp') => (ext === 'jpg' ? 'image/jpeg' : `image/${ext}`);
export const buildPostPath = (userId: string, uuid: string, ext: string) => `${userId}/post-${uuid.replace(/-/g, '').toLowerCase()}.${ext}`;

export type CommunityErrorCode = 'offline' | 'signed_out' | 'suspended' | 'muted' | 'limit' | 'not_found' | 'permission' | 'too_large' | 'bad_type' | 'upload_failed' | 'unknown';
export const COMMUNITY_ERRORS: Record<CommunityErrorCode, { ar: string; en: string }> = {
  offline: { ar: 'مفيش إنترنت. جرّب تاني.', en: 'No connection. Try again.' },
  signed_out: { ar: 'سجّل دخول الأول.', en: 'Sign in first.' },
  suspended: { ar: 'حسابك موقوف دلوقتي. كلّم الدعم.', en: 'Your account is suspended. Contact Support.' },
  muted: { ar: 'النشر متوقف عندك مؤقتاً. السبب في الإشعارات.', en: 'Posting is paused for you. See your notifications.' },
  limit: { ar: 'وصلت للحد اليومي. جرّب بكرة.', en: 'You reached the daily limit. Try tomorrow.' },
  not_found: { ar: 'المنشور ده مبقاش موجود.', en: 'This post is no longer available.' },
  permission: { ar: 'اسمح للتطبيق يفتح الصور عشان تختار الصورة.', en: 'Allow photo access to choose a picture.' },
  too_large: { ar: 'الصورة أكبر من 5 ميجا أو أبعادها مش مناسبة.', en: 'The picture is over 5 MB or its size does not fit.' },
  bad_type: { ar: 'اختار صورة JPG أو PNG أو WebP.', en: 'Choose a JPG, PNG or WebP picture.' },
  upload_failed: { ar: 'معرفناش نرفع الصورة. جرّب تاني.', en: 'Could not upload the picture. Try again.' },
  unknown: { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Something went wrong. Try again.' },
};

/** Server message → code; the raw text is never shown. */
export function mapCommunityError(message: string | null | undefined): CommunityErrorCode {
  const m = message ?? '';
  if (/sign in required|jwt/i.test(m)) return 'signed_out';
  if (/suspended/i.test(m)) return 'suspended';
  if (/posting muted/i.test(m)) return 'muted';
  if (/daily posting limit/i.test(m)) return 'limit';
  if (/not found/i.test(m)) return 'not_found';
  if (/fetch|network/i.test(m)) return 'offline';
  return 'unknown';
}
