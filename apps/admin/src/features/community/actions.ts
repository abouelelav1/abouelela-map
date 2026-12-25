'use server';

import { COMMUNITY_ROLES } from '@abouelela/shared';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { parseReview, validateGuide, validateStream, type Section } from './domain/community';
import { deletePicture, endStream, loadHeroOptions, reviewPost, saveRow, setGuideActive, setRole } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function go(section: Section, params: Record<string, string>): never {
  redirect(`/community?${new URLSearchParams({ section, ...params }).toString()}`);
}
async function start(fd: FormData, section: Section) {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const text = (key: string) => String(fd.get(key) ?? '');
  const id = text('id');
  if (id && !UUID.test(id)) go(section, { error: 'not_found' });
  return { db, text, id };
}

export async function reviewPostAction(fd: FormData): Promise<void> {
  const { db, text, id } = await start(fd, 'posts');
  const parsed = parseReview(text('decision'), text('note'));
  if (!id) go('posts', { error: 'not_found' });
  if (!parsed.ok) go('posts', { error: parsed.error });
  const res = await reviewPost(db, id, parsed.data);
  if (!res.ok) go('posts', { error: res.error });
  revalidatePath('/community');
  if (res.data.fileLeft) go('posts', { status: parsed.data.status, error: 'file_left' });
  go('posts', { notice: parsed.data.status });
}

export async function deletePictureAction(fd: FormData): Promise<void> {
  const { db, id } = await start(fd, 'posts');
  if (!id || !(await deletePicture(db, id))) go('posts', { error: 'file_left' });
  revalidatePath('/community');
  go('posts', { notice: 'file_deleted' });
}

export async function setRoleAction(fd: FormData): Promise<void> {
  const { db, text, id } = await start(fd, 'posts');
  const role = COMMUNITY_ROLES.find((r) => r === text('role'));
  if (!id || !role) go('posts', { error: 'invalid' });
  const res = await setRole(db, id, role);
  if (!res.ok) go('posts', { error: res.error });
  revalidatePath('/community');
  go('posts', { status: text('status'), notice: 'role' });
}

export async function saveStreamAction(fd: FormData): Promise<void> {
  const { db, text, id } = await start(fd, 'streams');
  const edit: Record<string, string> = id ? { edit: id } : {};
  const parsed = validateStream({ name: text('name'), url: text('url'), avatar: text('avatar'), title: text('title'), viewers: text('viewers'), hours: text('hours'), sortOrder: text('sort_order') }, Date.now());
  if (!parsed.ok) go('streams', { error: parsed.error, ...edit });
  if (!id && !parsed.data.live_until) go('streams', { error: 'bad_hours' });
  const res = await saveRow(db, 'live_streams', id || null, parsed.data);
  if (!res.ok) go('streams', { error: res.error, ...edit });
  revalidatePath('/community');
  go('streams', { notice: 'saved' });
}

export async function endStreamAction(fd: FormData): Promise<void> {
  const { db, id } = await start(fd, 'streams');
  const res = await endStream(db, id);
  if (!res.ok) go('streams', { error: res.error });
  revalidatePath('/community');
  go('streams', { notice: 'ended' });
}

export async function saveGuideAction(fd: FormData): Promise<void> {
  const { db, text, id } = await start(fd, 'guides');
  const edit: Record<string, string> = id ? { edit: id } : {};
  const heroes = new Set((await loadHeroOptions(db)).map((h) => h.slug));
  const parsed = validateGuide({ video: text('video'), title: text('title'), channel: text('channel'), hero: text('hero'), patch: text('patch'), duration: text('duration'), sortOrder: text('sort_order') }, heroes);
  if (!parsed.ok) go('guides', { error: parsed.error, ...edit });
  const res = await saveRow(db, 'youtube_guides', id || null, parsed.data);
  if (!res.ok) go('guides', { error: res.error, ...edit });
  revalidatePath('/community');
  go('guides', { notice: 'saved' });
}

export async function toggleGuideAction(fd: FormData): Promise<void> {
  const { db, text, id } = await start(fd, 'guides');
  const res = await setGuideActive(db, id, text('next_active') === 'true');
  if (!res.ok) go('guides', { error: res.error });
  revalidatePath('/community');
  go('guides', { notice: 'saved' });
}
