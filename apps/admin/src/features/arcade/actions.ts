'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { validateGame, validateReward, validateSlice } from './domain/arcade';
import { saveGame, saveReward, saveSlice } from './repository';

async function start(fd: FormData) {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  return { db, text: (key: string) => String(fd.get(key) ?? '') };
}
function finish(res: { ok: true } | { ok: false; error: string }): never {
  if (!res.ok) redirect(`/arcade?error=${res.error}`);
  revalidatePath('/arcade');
  redirect('/arcade?notice=saved');
}

export async function saveGameAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  const parsed = validateGame(text('slug'), text('coins'), text('xp'), fd.get('active') === 'on');
  finish(parsed.ok ? await saveGame(db, parsed.data) : parsed);
}
export async function saveSliceAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  const parsed = validateSlice(text('slot'), text('kind'), text('amount'), text('weight'));
  finish(parsed.ok ? await saveSlice(db, parsed.data) : parsed);
}
export async function saveRewardAction(fd: FormData): Promise<void> {
  const { db, text } = await start(fd);
  const parsed = validateReward(text('kind'), text('coins'), text('xp'), text('per_day'));
  finish(parsed.ok ? await saveReward(db, parsed.data) : parsed);
}
