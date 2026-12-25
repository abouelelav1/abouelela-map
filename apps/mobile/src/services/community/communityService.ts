import { COMMUNITY_IMAGE_MAX_BYTES, COMMUNITY_MEDIA_BUCKET, type CommunityPost, type LiveStream, type PostKind, type YouTubeGuide } from '@abouelela/shared';
import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';

import {
  buildPostPath, contentTypeOf, imageExtension, mapCommunityError, parseComments, parseGuides, parseMyPosts, parsePosts, parseStreams,
  type CommunityComment, type CommunityErrorCode, type MyPost,
} from '@/domain/community/rules';
import { getSupabaseClient, getSupabaseUrl } from '@/lib/supabase';

export class CommunityError extends Error {
  constructor(readonly code: CommunityErrorCode) {
    super(code);
    this.name = 'CommunityError';
  }
}

function client() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new CommunityError('offline');
  return supabase;
}
const check = (error: { message: string } | null) => {
  if (error) throw new CommunityError(mapCommunityError(error.message));
};

export const FEED_PAGE = 10;
export const COMMENTS_PAGE = 30;

export async function fetchFeed(before: string | null): Promise<CommunityPost[]> {
  const { data, error } = await client().rpc('get_community_feed', { p_before: before, p_limit: FEED_PAGE });
  check(error);
  return parsePosts(data);
}
export async function fetchPost(id: string): Promise<CommunityPost | null> {
  const { data, error } = await client().rpc('get_community_feed', { p_post: id, p_limit: 1 });
  check(error);
  return parsePosts(data)[0] ?? null;
}
export async function fetchStreams(): Promise<LiveStream[]> {
  const { data, error } = await client().from('live_streams')
    .select('id, creator_name, avatar_url, platform, stream_url, title, viewer_count, viewers_at, live_until')
    .gt('live_until', new Date().toISOString()).order('sort_order').order('created_at', { ascending: false }).limit(50);
  check(error);
  return parseStreams(data);
}
export async function fetchGuides(): Promise<YouTubeGuide[]> {
  const { data, error } = await client().from('youtube_guides')
    .select('id, video_id, title, channel_name, hero_id, patch, duration_seconds')
    .eq('is_active', true).order('sort_order').order('created_at', { ascending: false }).limit(500);
  check(error);
  return parseGuides(data);
}
export async function setLike(id: string, like: boolean): Promise<number> {
  const { data, error } = await client().rpc('set_community_like', { p_post: id, p_like: like });
  check(error);
  return Number(data) || 0;
}
export async function trackPosts(ids: string[], kind: 'view' | 'share'): Promise<void> {
  const { error } = await client().rpc('track_community', { p_posts: ids, p_kind: kind });
  check(error);
}
export async function fetchComments(postId: string, before: string | null): Promise<CommunityComment[]> {
  const { data, error } = await client().rpc('get_community_comments', { p_post: postId, p_before: before, p_limit: COMMENTS_PAGE });
  check(error);
  return parseComments(data);
}
export async function addComment(postId: string, body: string): Promise<void> {
  const { error } = await client().rpc('add_community_comment', { p_post: postId, p_body: body.trim() });
  check(error);
}
export async function deleteComment(id: string): Promise<void> {
  const { error } = await client().rpc('delete_my_community_comment', { p_comment: id });
  check(error);
}
export async function fetchMyPosts(userId: string): Promise<MyPost[]> {
  const { data, error } = await client().from('community_posts')
    .select('id, body, image_path, status, review_note, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(20);
  check(error);
  return parseMyPosts(data);
}
export async function deletePost(id: string): Promise<void> {
  const { data, error } = await client().rpc('delete_my_community_post', { p_post: id });
  check(error);
  if (typeof data === 'string') await client().storage.from(COMMUNITY_MEDIA_BUCKET).remove([data]);
}

export function communityImageUrl(path: string): string | null {
  const base = getSupabaseUrl();
  return base ? `${base.replace(/\/$/, '')}/storage/v1/object/public/${COMMUNITY_MEDIA_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}` : null;
}

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
  ext: 'jpg' | 'png' | 'webp';
}
/** Opens the gallery; null when the player cancels. */
export async function pickPostImage(): Promise<PickedImage | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new CommunityError('permission');
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, exif: false });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  const ext = imageExtension(asset.mimeType);
  if (!ext) throw new CommunityError('bad_type');
  if (Math.min(asset.width, asset.height) < 50 || Math.max(asset.width, asset.height) > 12000) throw new CommunityError('too_large');
  return { uri: asset.uri, width: Math.round(asset.width), height: Math.round(asset.height), ext };
}

/** Sends a post for review, after uploading its picture if it has one. A refused post leaves no file behind. */
export async function submitPost(userId: string, input: { body: string; image: PickedImage | null }): Promise<void> {
  const supabase = client();
  const kind: PostKind = 'post';
  if (!input.image) {
    const { error } = await supabase.rpc('submit_community_post', { p_kind: kind, p_body: input.body.trim(), p_image_path: null, p_width: null, p_height: null });
    check(error);
    return;
  }
  let bytes: ArrayBuffer;
  try {
    bytes = await (await fetch(input.image.uri)).arrayBuffer();
  } catch {
    throw new CommunityError('upload_failed');
  }
  if (bytes.byteLength > COMMUNITY_IMAGE_MAX_BYTES) throw new CommunityError('too_large');
  const path = buildPostPath(userId, Crypto.randomUUID(), input.image.ext);
  const files = supabase.storage.from(COMMUNITY_MEDIA_BUCKET);
  const up = await files.upload(path, bytes, { contentType: contentTypeOf(input.image.ext), upsert: false });
  if (up.error) throw new CommunityError(/row-level security/i.test(up.error.message) ? 'limit' : 'upload_failed');
  const { error } = await supabase.rpc('submit_community_post', {
    p_kind: kind, p_body: input.body.trim(), p_image_path: path, p_width: input.image.width, p_height: input.image.height,
  });
  if (error) {
    await files.remove([path]);
    check(error);
  }
}
