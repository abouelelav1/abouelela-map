'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { formInt, validateAchievementInput } from './domain/achievements';
import { createAchievement, setAchievementActive, updateAchievement } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function go(params: Record<string, string>): never {
  redirect(`/achievements?${new URLSearchParams(params).toString()}`);
}

function parse(fd: FormData) {
  return validateAchievementInput({
    slug: String(fd.get('slug') ?? ''),
    titleAr: String(fd.get('title_ar') ?? ''),
    titleEn: String(fd.get('title_en') ?? ''),
    descriptionAr: String(fd.get('description_ar') ?? ''),
    descriptionEn: String(fd.get('description_en') ?? ''),
    category: String(fd.get('category') ?? 'general'),
    iconUrl: String(fd.get('icon_url') ?? ''),
    coinsReward: formInt(fd.get('coins_reward'), 0),
    xpReward: formInt(fd.get('xp_reward'), 0),
    sortOrder: formInt(fd.get('sort_order'), 100),
  });
}

async function database() {
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  return db;
}

export async function createAchievementAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const parsed = parse(fd);
  if (!parsed.ok) go({ error: parsed.error });
  const res = await createAchievement(await database(), parsed.data);
  if (!res.ok) go({ error: res.error });
  revalidatePath('/achievements');
  go({ notice: 'created' });
}

export async function updateAchievementAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_id' });
  const parsed = parse(fd);
  if (!parsed.ok) go({ error: parsed.error, edit: id });
  const res = await updateAchievement(await database(), id, parsed.data);
  if (!res.ok) go({ error: res.error, edit: id });
  revalidatePath('/achievements');
  go({ notice: 'updated' });
}

export async function toggleAchievementAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const nextActive = String(fd.get('next_active') ?? '') === 'true';
  if (!UUID.test(id)) go({ error: 'invalid_id' });
  const res = await setAchievementActive(await database(), id, nextActive);
  if (!res.ok) go({ error: res.error });
  revalidatePath('/achievements');
  go({ notice: nextActive ? 'activated' : 'paused' });
}
