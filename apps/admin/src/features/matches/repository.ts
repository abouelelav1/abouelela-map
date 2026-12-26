import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import type { Draft, Hero, MatchStatus, NewMatch, Play, VideoStatus } from './domain/matches';

export interface MatchRow {
  id: string;
  video_id: string;
  title: string;
  draft_start: number;
  game_start: number;
  game_end: number;
  source_url: string | null;
  status: MatchStatus;
  draft: Draft | null;
  play: Play | null;
  tokens: number;
  tries: number;
  error: string | null;
  next_at: string | null;
  review_note: string | null;
  created_at: string;
}
const COLUMNS = 'id,video_id,title,draft_start,game_start,game_end,source_url,status,draft,play,tokens,tries,error,next_at,review_note,created_at';

export interface VideoRow { id: string; video_id: string; title: string | null; status: VideoStatus; games: number | null; error: string | null; next_at: string | null }
export async function loadVideos(db: SupabaseClient): Promise<VideoRow[]> {
  const { data } = await db.from('match_videos').select('id,video_id,title,status,games,error,next_at').is('deleted_at', null).order('created_at', { ascending: false }).limit(60);
  return (data ?? []) as VideoRow[];
}

export async function loadMatches(db: SupabaseClient): Promise<Result<MatchRow[]>> {
  const { data, error } = await db.from('match_analyses').select(COLUMNS).is('deleted_at', null).order('created_at', { ascending: false }).limit(200);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok((data ?? []) as unknown as MatchRow[]);
}

export async function loadHeroes(db: SupabaseClient): Promise<Hero[]> {
  const { data } = await db.from('official_heroes').select('slug,name').order('name').limit(500);
  return ((data ?? []) as Hero[]).filter((h) => h.slug && h.name);
}

type Outcome = { ok: true } | { ok: false; error: string };
async function call(db: SupabaseClient, name: string, params: Record<string, unknown>): Promise<Outcome> {
  const { error } = await db.rpc(name, params);
  if (!error) return { ok: true };
  return { ok: false, error: error.code === 'P0002' ? 'not_found' : (mapDbError(error) ?? 'unknown') };
}

export const addMatch = (db: SupabaseClient, m: NewMatch) =>
  call(db, 'admin_add_match_analysis', { p_video_id: m.videoId, p_title: m.title, p_draft_start: m.draftStart, p_game_start: m.gameStart, p_game_end: m.gameEnd, p_source_url: m.sourceUrl });
export const reviewMatch = (db: SupabaseClient, id: string, approve: boolean, note: string, draft: Draft | null, keep: number[] | null = null) =>
  call(db, 'admin_review_match_analysis', { p_id: id, p_approve: approve, p_note: note, p_draft: draft, p_keep: keep });
export const retryMatch = (db: SupabaseClient, id: string) => call(db, 'admin_retry_match_analysis', { p_id: id });
export const deleteMatch = (db: SupabaseClient, id: string) => call(db, 'admin_delete_match_analysis', { p_id: id });
export const addVideos = (db: SupabaseClient, ids: string[]) => call(db, 'admin_add_match_videos', { p_video_ids: ids });
export const changeVideo = (db: SupabaseClient, id: string, action: 'retry' | 'delete') => call(db, 'admin_change_match_video', { p_id: id, p_action: action });
