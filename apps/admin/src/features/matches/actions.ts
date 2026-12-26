'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { MAX_VIDEOS, readDraft, readVideoIds, validateMatch } from './domain/matches';
import { addMatch, addVideos, changeVideo, deleteMatch, loadHeroes, loadMatches, retryMatch, reviewMatch } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function start(fd: FormData) {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  return { db, text: (key: string) => String(fd.get(key) ?? '') };
}
function finish(res: { ok: true } | { ok: false; error: string }, notice: string, id = ''): never {
  const open = id ? `&open=${id}` : '';
  if (!res.ok) redirect(`/matches?error=${res.error}${open}`);
  revalidatePath('/matches');
  redirect(`/matches?notice=${notice}${open}`);
}

export async function addMatchAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  const parsed = validateMatch({ video: text('video'), title: text('title'), draftStart: text('draft_start'), gameStart: text('game_start'), gameEnd: text('game_end'), source: text('source') });
  finish(parsed.ok ? await addMatch(db, parsed.data) : parsed, 'added');
}

export async function addVideosAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  const ids = readVideoIds(text('links'));
  finish(!ids.length ? { ok: false, error: 'bad_video' } : ids.length > MAX_VIDEOS ? { ok: false, error: 'too_many' } : await addVideos(db, ids), 'videos_added');
}

export async function changeVideoAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  const action = text('action') === 'delete' ? 'delete' : 'retry';
  finish(UUID.test(text('id')) ? await changeVideo(db, text('id'), action) : { ok: false, error: 'not_found' }, action === 'delete' ? 'deleted' : 'retried');
}

export async function reviewMatchAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  const id = text('id');
  if (!UUID.test(id)) finish({ ok: false, error: 'not_found' }, '');
  const approve = text('decision') === 'approve';
  if (!approve) finish(await reviewMatch(db, id, false, text('note').slice(0, 1000), null), 'rejected');
  const [heroes, rows] = await Promise.all([loadHeroes(db), loadMatches(db)]);
  const row = rows.ok ? rows.data.find((r) => r.id === id) : null;
  if (!row) finish({ ok: false, error: 'not_found' }, '');
  const draft = readDraft(text, heroes, row.draft?.unsure ?? []);
  const keep = fd.getAll('keep').map(Number).filter((n) => Number.isInteger(n) && n >= 0);
  if (!keep.length) finish({ ok: false, error: 'no_moments' }, '', id);
  // A lesson about the wrong heroes is worse than none.
  if (draft.problems.length) finish({ ok: false, error: draft.problems[0]! }, '', id);
  finish(await reviewMatch(db, id, true, text('note').slice(0, 1000), draft, keep), 'approved');
}

export async function retryMatchAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  finish(UUID.test(text('id')) ? await retryMatch(db, text('id')) : { ok: false, error: 'not_found' }, 'retried');
}

export async function deleteMatchAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  finish(UUID.test(text('id')) ? await deleteMatch(db, text('id')) : { ok: false, error: 'not_found' }, 'deleted');
}
