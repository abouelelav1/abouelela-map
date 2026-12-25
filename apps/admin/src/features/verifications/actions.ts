'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { NOTES_MAX, validateRejectReason } from './domain/verifications';
import { notifyPlayer } from '@/features/notifications/dispatcher';
import { verificationApprovedPayload, verificationRejectedPayload } from '@/features/notifications/domain/notifications';
import { approveVerification, rejectVerification } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only same-page query strings survive as the return target (no open redirect). */
function backTo(fd: FormData, extra: Record<string, string>): string {
  const raw = String(fd.get('back') ?? '');
  const params = new URLSearchParams(/^[a-z0-9=&_%-]*$/i.test(raw) ? raw : '');
  params.delete('notice');
  params.delete('error');
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  return `/verifications?${params.toString()}`;
}

/** Approve for good (an account is verified once). The RPC re-checks is_admin(), pending status and account clashes. */
export async function approveVerificationAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const notes = String(fd.get('notes') ?? '').trim().slice(0, NOTES_MAX) || null;
  if (!UUID.test(id)) redirect(backTo(fd, { error: 'not_found' }));
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const result = await approveVerification(db, id, notes);
  if (!result.ok) redirect(backTo(fd, { error: result.error }));
  const { data: vRow } = await db.from('player_verifications').select('user_id').eq('id', id).maybeSingle();
  if (vRow?.user_id) await notifyPlayer(db, String(vRow.user_id), verificationApprovedPayload());
  revalidatePath('/verifications');
  redirect(backTo(fd, { notice: 'approved' }));
}

/** Reject with a reason the player reads in the app. */
export async function rejectVerificationAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) redirect(backTo(fd, { error: 'not_found' }));
  const reason = validateRejectReason(String(fd.get('reason') ?? ''));
  if (!reason.ok) redirect(backTo(fd, { error: reason.error }));
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const result = await rejectVerification(db, id, reason.reason);
  if (!result.ok) redirect(backTo(fd, { error: result.error }));
  const { data: vRow } = await db.from('player_verifications').select('user_id').eq('id', id).maybeSingle();
  if (vRow?.user_id) await notifyPlayer(db, String(vRow.user_id), verificationRejectedPayload(reason.reason));
  revalidatePath('/verifications');
  redirect(backTo(fd, { notice: 'rejected' }));
}
