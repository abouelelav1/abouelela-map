'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function go(params: Record<string, string>): never {
  redirect(`/official?${new URLSearchParams(params).toString()}`);
}

export async function syncNowAction(): Promise<void> {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const { error } = await db.rpc('admin_official_sync_now');
  if (error) go({ error: 'sync_failed' });
  revalidatePath('/official');
  go({ notice: 'sync_started' });
}

export async function importPatchAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const version = String(fd.get('version') ?? '').trim();
  const text = String(fd.get('text') ?? '');
  const date = String(fd.get('date') ?? '').trim() || null;
  if (!/^\d+\.\d+\.\d+$/.test(version)) go({ error: 'bad_version' });
  if (text.trim().length < 20) go({ error: 'empty_text' });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const { data, error } = await db.rpc('admin_import_patch', { p_version: version, p_text: text.slice(0, 200_000), p_published_on: date });
  if (error) go({ error: error.message.includes('no hero adjustments') ? 'no_adjustments' : 'import_failed' });
  const r = (data ?? {}) as { heroes?: number; buffs?: number; nerfs?: number };
  revalidatePath('/official');
  go({ notice: 'imported', heroes: String(r.heroes ?? 0), buffs: String(r.buffs ?? 0), nerfs: String(r.nerfs ?? 0), v: version });
}
