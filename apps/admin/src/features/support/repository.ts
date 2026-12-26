import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import { IDEA_CATEGORIES } from './domain/support';
import type {
  SupportCategory,
  SupportPriority,
  SupportStatus,
  SupportStatusFilter,
} from './domain/support';

export interface SupportTicketRow {
  id: string;
  user_id: string;
  category: SupportCategory;
  subject: string;
  status: SupportStatus;
  priority: SupportPriority;
  related_payment_order_id: string | null;
  related_tournament_id: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

export interface SupportMessageRow {
  id: string;
  ticket_id: string;
  author_id: string;
  is_staff: boolean;
  body: string;
  attachment_path: string | null;
  created_at: string;
}

export interface SupportDashboardData {
  tickets: SupportTicketRow[];
  messagesByTicket: Map<string, SupportMessageRow[]>;
  authorNames: Map<string, string>;
  counts: Record<SupportStatus, number>;
  /** Pictures of ideas, by path. The links work for ten minutes. */
  pictures: Map<string, string>;
}

export async function loadSupportDashboard(
  db: SupabaseClient,
  statusFilter: SupportStatusFilter,
  ideasOnly = false,
): Promise<Result<SupportDashboardData>> {
  let ticketsQuery = db
    .from('support_tickets')
    .select('id,user_id,category,subject,status,priority,related_payment_order_id,related_tournament_id,assigned_to,created_at,updated_at,closed_at')
    .order('updated_at', { ascending: false })
    .limit(50);

  if (statusFilter !== 'all') {
    ticketsQuery = ticketsQuery.eq('status', statusFilter);
  }

  if (ideasOnly) ticketsQuery = ticketsQuery.in('category', [...IDEA_CATEGORIES]);

  const [ticketsRes, allStatusesRes] = await Promise.all([
    ticketsQuery,
    db.from('support_tickets').select('status'),
  ]);

  if (ticketsRes.error) return fail(mapDbError(ticketsRes.error) ?? 'unknown');

  const tickets = (ticketsRes.data ?? []) as SupportTicketRow[];
  const counts: Record<SupportStatus, number> = {
    open: 0,
    in_progress: 0,
    awaiting_user: 0,
    resolved: 0,
    closed: 0,
  };
  for (const r of (allStatusesRes.data ?? []) as { status: SupportStatus }[]) {
    if (r.status in counts) counts[r.status] += 1;
  }

  const ticketIds = tickets.map((t) => t.id);
  const messagesRes = ticketIds.length
    ? await db
        .from('support_ticket_messages')
        .select('id,ticket_id,author_id,is_staff,body,attachment_path,created_at')
        .in('ticket_id', ticketIds)
        .order('created_at', { ascending: true })
    : { data: [] };

  const messages = (messagesRes.data ?? []) as SupportMessageRow[];
  const messagesByTicket = new Map<string, SupportMessageRow[]>();
  for (const m of messages) {
    const list = messagesByTicket.get(m.ticket_id) ?? [];
    list.push(m);
    messagesByTicket.set(m.ticket_id, list);
  }

  const userIds = [
    ...new Set([
      ...tickets.map((t) => t.user_id),
      ...messages.map((m) => m.author_id),
    ]),
  ];
  const profilesRes = userIds.length
    ? await db.from('profiles').select('id,display_name').in('id', userIds)
    : { data: [] };

  const authorNames = new Map(
    ((profilesRes.data ?? []) as { id: string; display_name: string | null }[]).map((p) => [
      p.id,
      p.display_name?.trim() || 'Player',
    ]),
  );

  const ideas = new Set(tickets.filter((t) => (IDEA_CATEGORIES as readonly string[]).includes(t.category)).map((t) => t.id));
  const paths = messages.flatMap((m) => (m.attachment_path && ideas.has(m.ticket_id) ? [m.attachment_path] : []));
  const signed = paths.length ? (await db.storage.from('idea-pictures').createSignedUrls(paths, 600)).data : [];
  const pictures = new Map((signed ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])));

  return ok({ tickets, messagesByTicket, authorNames, counts, pictures });
}

export async function replyToSupportTicket(
  db: SupabaseClient,
  ticketId: string,
  adminId: string,
  body: string,
  nextStatus: SupportStatus,
): Promise<Result<void>> {
  const msgRes = await db.from('support_ticket_messages').insert({
    ticket_id: ticketId,
    author_id: adminId,
    body,
  });
  if (msgRes.error) return fail(mapDbError(msgRes.error) ?? 'unknown');

  const updRes = await db
    .from('support_tickets')
    .update({
      status: nextStatus,
      assigned_to: adminId,
      closed_at: nextStatus === 'closed' ? new Date().toISOString() : null,
    })
    .eq('id', ticketId);
  return updRes.error ? fail(mapDbError(updRes.error) ?? 'unknown') : ok(undefined);
}

export async function updateSupportTicketMeta(
  db: SupabaseClient,
  ticketId: string,
  adminId: string,
  status: SupportStatus,
  priority: SupportPriority,
): Promise<Result<void>> {
  const { error } = await db
    .from('support_tickets')
    .update({
      status,
      priority,
      assigned_to: adminId,
      closed_at: status === 'closed' ? new Date().toISOString() : null,
    })
    .eq('id', ticketId);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}
