import {
  mapSupportError,
  type SupportActionError,
  type SupportCategory,
  type SupportContextOptions,
  type SupportMessageItem,
  type SupportPriority,
  type SupportStatus,
  type SupportTicketItem,
  type SupportTicketThread,
} from '@/domain/support/rules';
import { getSupabaseClient } from '@/lib/supabase';

export class SupportActionFailure extends Error {
  constructor(readonly code: SupportActionError) {
    super(code);
    this.name = 'SupportActionFailure';
  }
}

function toTicketItem(row: Record<string, unknown>): SupportTicketItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    category: String(row.category ?? 'other') as SupportCategory,
    subject: String(row.subject ?? ''),
    status: String(row.status ?? 'open') as SupportStatus,
    priority: String(row.priority ?? 'normal') as SupportPriority,
    relatedPaymentOrderId: row.related_payment_order_id ? String(row.related_payment_order_id) : null,
    relatedTournamentId: row.related_tournament_id ? String(row.related_tournament_id) : null,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
    closedAt: row.closed_at ? String(row.closed_at) : null,
  };
}

export async function fetchMySupportTickets(userId: string | null): Promise<SupportTicketItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from('support_tickets')
    .select('id,user_id,category,subject,status,priority,related_payment_order_id,related_tournament_id,created_at,updated_at,closed_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) throw new SupportActionFailure(mapSupportError(error));
  return ((data ?? []) as Record<string, unknown>[]).map(toTicketItem);
}

export async function fetchSupportContextOptions(
  userId: string | null,
  isAr: boolean,
): Promise<SupportContextOptions> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return { paymentOrders: [], tournaments: [] };

  const [ordersRes, toursRes] = await Promise.all([
    supabase
      .from('payment_orders')
      .select('id,amount_egp,status,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('tournaments')
      .select('id,title')
      .is('deleted_at', null)
      .neq('status', 'draft')
      .order('starts_at', { ascending: false })
      .limit(10),
  ]);

  const paymentOrders = ((ordersRes.data ?? []) as Record<string, unknown>[]).map((o) => ({
    id: String(o.id),
    label: `#${String(o.id).slice(0, 8)} • ${Number(o.amount_egp ?? 0)} EGP (${String(o.status ?? '')})`,
  }));

  const tournaments = ((toursRes.data ?? []) as Record<string, unknown>[]).map((t) => {
    const title = (t.title ?? {}) as { ar?: string; en?: string };
    return {
      id: String(t.id),
      label: (isAr ? title.ar : title.en) || title.en || title.ar || 'Tournament',
    };
  });

  return { paymentOrders, tournaments };
}

export async function fetchSupportTicketThread(ticketId: string): Promise<SupportTicketThread | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [ticketRes, msgsRes] = await Promise.all([
    supabase
      .from('support_tickets')
      .select('id,user_id,category,subject,status,priority,related_payment_order_id,related_tournament_id,created_at,updated_at,closed_at')
      .eq('id', ticketId)
      .maybeSingle(),
    supabase
      .from('support_ticket_messages')
      .select('id,ticket_id,author_id,is_staff,body,attachment_path,created_at')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true }),
  ]);

  if (ticketRes.error) throw new SupportActionFailure(mapSupportError(ticketRes.error));
  if (!ticketRes.data) return null;
  if (msgsRes.error) throw new SupportActionFailure(mapSupportError(msgsRes.error));

  const messages: SupportMessageItem[] = ((msgsRes.data ?? []) as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    ticketId: String(m.ticket_id),
    authorId: String(m.author_id),
    isStaff: Boolean(m.is_staff),
    body: String(m.body ?? ''),
    hasPicture: Boolean(m.attachment_path),
    createdAt: String(m.created_at ?? ''),
  }));

  return {
    ticket: toTicketItem(ticketRes.data as Record<string, unknown>),
    messages,
  };
}

export async function createSupportTicket(
  userId: string,
  input: {
    category: SupportCategory;
    subject: string;
    body: string;
    relatedPaymentOrderId: string | null;
    relatedTournamentId: string | null;
    /** The player's own upload in `idea-pictures`. */
    attachmentPath?: string | null;
  },
): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SupportActionFailure('offline');

  const ticketRes = await supabase
    .from('support_tickets')
    .insert({
      user_id: userId,
      category: input.category,
      subject: input.subject,
      related_payment_order_id: input.relatedPaymentOrderId,
      related_tournament_id: input.relatedTournamentId,
    })
    .select('id')
    .single();

  if (ticketRes.error || !ticketRes.data) {
    throw new SupportActionFailure(mapSupportError(ticketRes.error));
  }
  const ticketId = String((ticketRes.data as { id: string }).id);

  const msgRes = await supabase.from('support_ticket_messages').insert({
    ticket_id: ticketId,
    author_id: userId,
    body: input.body,
    attachment_path: input.attachmentPath ?? null,
  });
  if (msgRes.error) throw new SupportActionFailure(mapSupportError(msgRes.error));

  return ticketId;
}

export async function sendSupportReply(userId: string, ticketId: string, body: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SupportActionFailure('offline');

  const { error } = await supabase.from('support_ticket_messages').insert({
    ticket_id: ticketId,
    author_id: userId,
    body,
  });
  if (error) throw new SupportActionFailure(mapSupportError(error));
}

export async function closeMySupportTicket(ticketId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SupportActionFailure('offline');

  const { error } = await supabase.rpc('close_my_ticket', { p_ticket_id: ticketId });
  if (error) throw new SupportActionFailure(mapSupportError(error));
}
