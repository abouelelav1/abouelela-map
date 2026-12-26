export const SUPPORT_CATEGORIES = ['account', 'verification', 'payment', 'tournament', 'bug', 'other'] as const;
/** Tickets the idea window sends (migration 065). The support form does not offer them. */
export const IDEA_KINDS = ['idea', 'design', 'skin'] as const;
export type IdeaKind = (typeof IDEA_KINDS)[number];
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number] | IdeaKind;

export const SUPPORT_STATUSES = ['open', 'in_progress', 'awaiting_user', 'resolved', 'closed'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const SUPPORT_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_LIMITS = {
  subjectMin: 5,
  subjectMax: 120,
  bodyMin: 1,
  bodyMax: 2000,
  maxOpenTickets: 5,
} as const;

export const SUPPORT_CATEGORY_LABELS: Record<SupportCategory, { ar: string; en: string }> = {
  account: { ar: 'الحساب', en: 'Account' },
  verification: { ar: 'توثيق الحساب', en: 'Verification' },
  payment: { ar: 'المدفوعات', en: 'Payment' },
  tournament: { ar: 'البطولات', en: 'Tournament' },
  bug: { ar: 'مشكلة تقنية', en: 'Bug Report' },
  other: { ar: 'أخرى', en: 'Other' },
  idea: { ar: 'اقتراح', en: 'Suggestion' },
  design: { ar: 'تصميم', en: 'Design' },
  skin: { ar: 'سكن باسمك', en: 'Skin with your name' },
};

export const SUPPORT_STATUS_LABELS: Record<SupportStatus, { ar: string; en: string }> = {
  open: { ar: 'مفتوحة', en: 'Open' },
  in_progress: { ar: 'قيد المراجعة', en: 'In Progress' },
  awaiting_user: { ar: 'بانتظار ردك', en: 'Awaiting Reply' },
  resolved: { ar: 'تم الحل', en: 'Resolved' },
  closed: { ar: 'مغلقة', en: 'Closed' },
};

export interface SupportTicketItem {
  id: string;
  userId: string;
  category: SupportCategory;
  subject: string;
  status: SupportStatus;
  priority: SupportPriority;
  relatedPaymentOrderId: string | null;
  relatedTournamentId: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface SupportMessageItem {
  id: string;
  ticketId: string;
  authorId: string;
  isStaff: boolean;
  body: string;
  hasPicture: boolean;
  createdAt: string;
}

export interface SupportTicketThread {
  ticket: SupportTicketItem;
  messages: SupportMessageItem[];
}

export interface SupportContextOptions {
  paymentOrders: { id: string; label: string }[];
  tournaments: { id: string; label: string }[];
}

export type SupportFormError = 'bad_category' | 'bad_subject' | 'bad_body';
export type SupportActionError =
  | 'offline'
  | 'signed_out'
  | 'open_limit_reached'
  | 'ticket_closed'
  | 'payment_not_found'
  | 'not_found'
  | 'picture_failed'
  | 'unknown';

export function isTicketOpen(status: SupportStatus): boolean {
  return status !== 'resolved' && status !== 'closed';
}

export function validateNewTicketInput(input: {
  category: string;
  subject: string;
  body: string;
  relatedPaymentOrderId?: string | null;
  relatedTournamentId?: string | null;
}):
  | {
      ok: true;
      value: {
        category: SupportCategory;
        subject: string;
        body: string;
        relatedPaymentOrderId: string | null;
        relatedTournamentId: string | null;
      };
    }
  | { ok: false; error: SupportFormError } {
  if (!(SUPPORT_CATEGORIES as readonly string[]).includes(input.category)) {
    return { ok: false, error: 'bad_category' };
  }
  const subject = input.subject.trim();
  if (subject.length < SUPPORT_LIMITS.subjectMin || subject.length > SUPPORT_LIMITS.subjectMax) {
    return { ok: false, error: 'bad_subject' };
  }
  const body = input.body.trim();
  if (body.length < SUPPORT_LIMITS.bodyMin || body.length > SUPPORT_LIMITS.bodyMax) {
    return { ok: false, error: 'bad_body' };
  }
  return {
    ok: true,
    value: {
      category: input.category as SupportCategory,
      subject,
      body,
      relatedPaymentOrderId: input.category === 'payment' ? input.relatedPaymentOrderId ?? null : null,
      relatedTournamentId: input.category === 'tournament' ? input.relatedTournamentId ?? null : null,
    },
  };
}

export function validateTicketReply(raw: string): { ok: true; body: string } | { ok: false; error: 'bad_body' } {
  const body = raw.trim();
  if (body.length < SUPPORT_LIMITS.bodyMin || body.length > SUPPORT_LIMITS.bodyMax) {
    return { ok: false, error: 'bad_body' };
  }
  return { ok: true, body };
}

export function mapSupportError(error: { message?: string | null } | null | undefined): SupportActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('open ticket limit reached')) return 'open_limit_reached';
  if (msg.includes('ticket is closed')) return 'ticket_closed';
  if (msg.includes('payment order not found')) return 'payment_not_found';
  if (msg.includes('ticket not found')) return 'not_found';
  return 'unknown';
}
