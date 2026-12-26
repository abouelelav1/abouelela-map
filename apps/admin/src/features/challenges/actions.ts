'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { endChallenge, openChallenge } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function start() {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  return db;
}
function finish(res: { ok: true } | { ok: false; error: string }, notice: string): never {
  if (!res.ok) redirect(`/challenges?error=${encodeURIComponent(res.error)}`);
  revalidatePath('/challenges');
  redirect(`/challenges?notice=${notice}`);
}

export async function openChallengeAction(fd: FormData): Promise<void> {
  const db = await start();
  const question = String(fd.get('question') ?? '').trim();
  const options = fd.getAll('option').map((o) => String(o).trim()).filter(Boolean);
  const coins = Number(fd.get('coins'));
  const minutes = Number(fd.get('minutes'));
  if (question.length < 5 || question.length > 140) finish({ ok: false, error: 'bad_question' }, '');
  if (!Number.isInteger(coins) || coins < 1 || coins > 50) finish({ ok: false, error: 'bad_coins' }, '');
  if (!Number.isInteger(minutes)) finish({ ok: false, error: 'bad_minutes' }, '');
  finish(await openChallenge(db, { question, options, coins, minutes }), 'opened');
}

export async function endChallengeAction(fd: FormData): Promise<void> {
  const db = await start();
  const id = String(fd.get('id') ?? '');
  const raw = String(fd.get('correct') ?? '');
  if (!UUID.test(id)) finish({ ok: false, error: 'not_found' }, '');
  if (raw === 'cancel') finish(await endChallenge(db, id, null), 'cancelled');
  const correct = Number(raw);
  finish(raw && Number.isInteger(correct) ? await endChallenge(db, id, correct) : { ok: false, error: 'bad_choice' }, 'settled');
}
