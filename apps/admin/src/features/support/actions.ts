'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { validateStaffReply, validateTicketMetaUpdate } from './domain/support';
import { notifyPlayer } from '@/features/notifications/dispatcher';
import { supportReplyPayload } from '@/features/notifications/domain/notifications';
import { replyToSupportTicket, updateSupportTicketMeta } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function backTo(fd: FormData, extra: Record<string, string>): never {
  const status = String(fd.get('filter_status') ?? '');
  const params = new URLSearchParams();
  if (status && /^[a-z_]+$/.test(status)) params.set('status', status);
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  redirect(`/support?${params.toString()}`);
}

export async function replySupportTicketAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const ticketId = String(fd.get('ticket_id') ?? '');
  if (!UUID.test(ticketId)) backTo(fd, { error: 'invalid_ticket' });

  const checked = validateStaffReply(String(fd.get('body') ?? ''), String(fd.get('next_status') ?? 'awaiting_user'));
  if (!checked.ok) backTo(fd, { error: checked.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await replyToSupportTicket(db, ticketId, user.id, checked.body, checked.nextStatus);
  if (!res.ok) backTo(fd, { error: res.error });

  const { data: tRow } = await db.from('support_tickets').select('user_id,subject').eq('id', ticketId).maybeSingle();
  if (tRow?.user_id) await notifyPlayer(db, String(tRow.user_id), supportReplyPayload(ticketId, String(tRow.subject ?? '')));
  revalidatePath('/support');
  backTo(fd, { notice: 'replied' });
}

export async function updateSupportTicketAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const ticketId = String(fd.get('ticket_id') ?? '');
  if (!UUID.test(ticketId)) backTo(fd, { error: 'invalid_ticket' });

  const checked = validateTicketMetaUpdate(String(fd.get('status') ?? ''), String(fd.get('priority') ?? ''));
  if (!checked.ok) backTo(fd, { error: checked.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await updateSupportTicketMeta(db, ticketId, user.id, checked.status, checked.priority);
  if (!res.ok) backTo(fd, { error: res.error });

  revalidatePath('/support');
  backTo(fd, { notice: 'updated' });
}
