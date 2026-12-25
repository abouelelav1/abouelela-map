import 'server-only';

import { COMMUNITY_MEDIA_BUCKET, type CommunityRole } from '@abouelela/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import type { GuideRow, PostStatus, Review, StreamRow } from './domain/community';

export const POSTS_PAGE = 12;

export interface PostRow {
  id: string;
  user_id: string;
  kind: string;
  body: string;
  image_path: string | null;
  status: PostStatus;
  review_note: string | null;
  created_at: string;
  /** Null for a post of words only. */
  imageUrl: string | null;
  authorName: string;
  role: CommunityRole;
  fileStored: boolean;
}

export async function loadPosts(db: SupabaseClient, status: PostStatus, page = 1): Promise<Result<{ rows: PostRow[]; total: number; page: number }>> {
  const from = (page - 1) * POSTS_PAGE;
  const { data, error, count } = await db.from('community_posts')
    .select('id,user_id,kind,body,image_path,status,review_note,created_at', { count: 'exact' })
    .eq('status', status).order('created_at', { ascending: status === 'pending' }).order('id').range(from, from + POSTS_PAGE - 1);
  // A page past the end (its last post was just decided): go back to the first one.
  if (error && page > 1 && error.code === 'PGRST103') return loadPosts(db, status);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const base = data ?? [];
  const ids = [...new Set(base.map((p) => String(p.user_id)))];
  const [names, roles] = ids.length
    ? await Promise.all([db.from('profiles').select('id,display_name').in('id', ids), db.from('community_roles').select('user_id,role').in('user_id', ids)])
    : [{ data: [] }, { data: [] }];
  const nameOf = new Map((names.data ?? []).map((n) => [String(n.id), String(n.display_name)]));
  const roleOf = new Map((roles.data ?? []).map((r) => [String(r.user_id), r.role as CommunityRole]));
  const files = db.storage.from(COMMUNITY_MEDIA_BUCKET);
  // Refused posts keep their row; this shows whether the picture file is really gone.
  const stored = new Set<string>();
  if (status === 'rejected' || status === 'removed') {
    await Promise.all(ids.map(async (id) => {
      const list = await files.list(id, { limit: 100 });
      for (const f of list.data ?? []) stored.add(`${id}/${f.name}`);
    }));
  }
  const rows = base.map((p) => ({
    ...(p as Omit<PostRow, 'imageUrl' | 'authorName' | 'role' | 'fileStored'>),
    imageUrl: p.image_path ? files.getPublicUrl(p.image_path).data.publicUrl : null,
    authorName: nameOf.get(p.user_id) ?? p.user_id,
    role: roleOf.get(p.user_id) ?? 'player',
    fileStored: p.image_path !== null && stored.has(p.image_path),
  }));
  return ok({ rows, total: count ?? rows.length, page });
}

export async function countPending(db: SupabaseClient): Promise<number> {
  const { count } = await db.from('community_posts').select('id', { count: 'exact', head: true }).eq('status', 'pending');
  return count ?? 0;
}

async function removeFile(db: SupabaseClient, path: string): Promise<boolean> {
  const { data, error } = await db.storage.from(COMMUNITY_MEDIA_BUCKET).remove([path]);
  return !error && (data ?? []).length > 0;
}
const pathOf = async (db: SupabaseClient, postId: string) => {
  const { data } = await db.from('community_posts').select('image_path,status').eq('id', postId).maybeSingle();
  return data as { image_path: string | null; status: PostStatus } | null;
};

/** `fileLeft`: the decision is saved but the picture could not be deleted. */
export async function reviewPost(db: SupabaseClient, id: string, review: Review): Promise<Result<{ fileLeft: boolean }>> {
  const { error } = await db.rpc('admin_review_community_post', { p_post: id, p_status: review.status, p_note: review.note });
  if (error) return fail(mapDbError(error) ?? 'unknown');
  if (review.status === 'approved') return ok({ fileLeft: false });
  const post = await pathOf(db, id);
  return ok({ fileLeft: !post || (post.image_path !== null && !(await removeFile(db, post.image_path))) });
}

/** Only for posts already refused or taken down. */
export async function deletePicture(db: SupabaseClient, id: string): Promise<boolean> {
  const post = await pathOf(db, id);
  return post !== null && (post.status === 'rejected' || post.status === 'removed') && (post.image_path === null || (await removeFile(db, post.image_path)));
}

/** After a report took a post down. True when there is nothing left to delete. */
export async function removeReportedPicture(db: SupabaseClient, reportId: string): Promise<boolean> {
  const { data } = await db.from('content_reports').select('target_type,target_id').eq('id', reportId).maybeSingle();
  return !data || data.target_type !== 'community_post' || (await deletePicture(db, String(data.target_id)));
}

export async function setRole(db: SupabaseClient, userId: string, role: CommunityRole): Promise<Result<void>> {
  const { error } = await db.rpc('admin_set_community_role', { p_user_id: userId, p_role: role });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export type StoredStream = StreamRow & { id: string; live_until: string };
export type StoredGuide = GuideRow & { id: string; is_active: boolean };

export async function loadStreams(db: SupabaseClient): Promise<Result<StoredStream[]>> {
  const { data, error } = await db.from('live_streams')
    .select('id,creator_name,platform,stream_url,avatar_url,title,viewer_count,viewers_at,live_until,sort_order')
    .order('live_until', { ascending: false }).limit(200);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok((data ?? []) as StoredStream[]);
}
export async function loadGuides(db: SupabaseClient): Promise<Result<StoredGuide[]>> {
  const { data, error } = await db.from('youtube_guides')
    .select('id,video_id,title,channel_name,hero_id,patch,duration_seconds,sort_order,is_active')
    .order('sort_order').order('created_at', { ascending: false }).limit(500);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok((data ?? []) as StoredGuide[]);
}

export async function loadHeroOptions(db: SupabaseClient): Promise<{ slug: string; name: string }[]> {
  const { data } = await db.from('official_heroes').select('slug,name').order('name').limit(300);
  return (data ?? []).filter((h): h is { slug: string; name: string } => typeof h.slug === 'string');
}
export async function latestPatch(db: SupabaseClient): Promise<string | null> {
  const { data } = await db.from('official_patches').select('version').order('published_at', { ascending: false }).limit(1).maybeSingle();
  return (data?.version as string | undefined) ?? null;
}

export async function saveRow(db: SupabaseClient, table: 'live_streams' | 'youtube_guides', id: string | null, row: StreamRow | GuideRow): Promise<Result<void>> {
  const { data, error } = id
    ? await db.from(table).update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select('id')
    : await db.from(table).insert({ ...row }).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}
export async function endStream(db: SupabaseClient, id: string): Promise<Result<void>> {
  const { data, error } = await db.from('live_streams').update({ live_until: new Date().toISOString(), viewer_count: null, viewers_at: null }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}
export async function setGuideActive(db: SupabaseClient, id: string, active: boolean): Promise<Result<void>> {
  const { data, error } = await db.from('youtube_guides').update({ is_active: active, updated_at: new Date().toISOString() }).eq('id', id).select('id');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}
