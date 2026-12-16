'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { NOTES_MAX, validateExternalRef, validateRejectReason } from './domain/payments';
import { approvePaymentOrder, rejectPaymentOrder } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function backTo(fd: FormData, extra: Record<string, string>): string {
  const raw = String(fd.get('back') ?? '');
  const params = new URLSearchParams(/^[a-z0-9=&_%-]*$/i.test(raw) ? raw : '');
  params.delete('notice');
  params.delete('error');
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  return `/payments?${params.toString()}`;
}

export async function approvePaymentAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) redirect(backTo(fd, { error: 'not_found' }));

  const refCheck = validateExternalRef(String(fd.get('externalRef') ?? ''));
  if (!refCheck.ok) redirect(backTo(fd, { error: refCheck.error }));

  const notes = String(fd.get('notes') ?? '').trim().slice(0, NOTES_MAX) || null;
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const result = await approvePaymentOrder(db, id, refCheck.ref, notes);
  if (!result.ok) redirect(backTo(fd, { error: 'rpc_failed' }));

  revalidatePath('/payments');
  redirect(backTo(fd, { notice: 'approved' }));
}

export async function rejectPaymentAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) redirect(backTo(fd, { error: 'not_found' }));

  const reasonCheck = validateRejectReason(String(fd.get('reason') ?? ''));
  if (!reasonCheck.ok) redirect(backTo(fd, { error: reasonCheck.error }));

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const result = await rejectPaymentOrder(db, id, reasonCheck.reason);
  if (!result.ok) redirect(backTo(fd, { error: 'rpc_failed' }));

  revalidatePath('/payments');
  redirect(backTo(fd, { notice: 'rejected' }));
}
