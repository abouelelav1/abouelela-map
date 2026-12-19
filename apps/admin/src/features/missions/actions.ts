'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { validateMissionInput } from './domain/missions';
import { createMission, deleteMission, seedStarterMissions, toggleMissionActive } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function go(params: Record<string, string>): never {
  redirect(`/missions?${new URLSearchParams(params).toString()}`);
}

export async function createMissionAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const parsed = validateMissionInput({
    slug: String(fd.get('slug') ?? ''),
    titleAr: String(fd.get('title_ar') ?? ''),
    titleEn: String(fd.get('title_en') ?? ''),
    descriptionAr: String(fd.get('description_ar') ?? ''),
    descriptionEn: String(fd.get('description_en') ?? ''),
    cadence: String(fd.get('cadence') ?? 'daily'),
    eventKey: String(fd.get('event_key') ?? 'daily_login'),
    targetCount: Number(fd.get('target_count') ?? 1),
    xpReward: Number(fd.get('xp_reward') ?? 25),
    coinsReward: Number(fd.get('coins_reward') || 0),
  });
  if (!parsed.ok) go({ error: parsed.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await createMission(db, parsed.data);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'created' });
}

export async function toggleMissionAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const nextActive = String(fd.get('next_active') ?? '') === 'true';
  if (!UUID.test(id)) go({ error: 'invalid_id' });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await toggleMissionActive(db, id, nextActive);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'updated' });
}

export async function deleteMissionAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_id' });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await deleteMission(db, id);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'deleted' });
}

export async function seedStarterMissionsAction(): Promise<void> {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await seedStarterMissions(db);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'seeded' });
}
