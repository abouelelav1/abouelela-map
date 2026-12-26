export const SUPPORT_CATEGORIES = ['account', 'verification', 'payment', 'tournament', 'bug', 'other', 'idea', 'design', 'skin'] as const;
/** What the app's idea window sends (migration 065). */
export const IDEA_CATEGORIES = ['idea', 'design', 'skin'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_STATUSES = ['open', 'in_progress', 'awaiting_user', 'resolved', 'closed'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export type SupportStatusFilter = SupportStatus | 'all';

export const CATEGORY_LABELS: Record<SupportCategory, readonly [ar: string, en: string]> = {
  account: ['الحساب', 'Account'], verification: ['التوثيق', 'Verification'], payment: ['المدفوعات', 'Payment'], tournament: ['البطولات', 'Tournament'], bug: ['مشكلة تقنية', 'Bug'], other: ['أخرى', 'Other'],
  idea: ['اقتراح', 'Suggestion'], design: ['تصميم', 'Design'], skin: ['سكن باسم لاعب', 'Skin with a name'],
};

export const SUPPORT_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const REPLY_MIN = 1;
export const REPLY_MAX = 2000;

export function parseSupportStatusFilter(raw: string | undefined): SupportStatusFilter {
  if (!raw || raw === 'all') return 'all';
  return (SUPPORT_STATUSES as readonly string[]).includes(raw) ? (raw as SupportStatus) : 'open';
}

export function validateStaffReply(
  rawBody: string,
  rawNextStatus: string,
): { ok: true; body: string; nextStatus: SupportStatus } | { ok: false; error: 'bad_reply' | 'bad_status' } {
  const body = rawBody.trim();
  if (body.length < REPLY_MIN || body.length > REPLY_MAX) {
    return { ok: false, error: 'bad_reply' };
  }
  if (!(SUPPORT_STATUSES as readonly string[]).includes(rawNextStatus)) {
    return { ok: false, error: 'bad_status' };
  }
  return { ok: true, body, nextStatus: rawNextStatus as SupportStatus };
}

export function validateTicketMetaUpdate(
  rawStatus: string,
  rawPriority: string,
): { ok: true; status: SupportStatus; priority: SupportPriority } | { ok: false; error: 'bad_status' | 'bad_priority' } {
  if (!(SUPPORT_STATUSES as readonly string[]).includes(rawStatus)) {
    return { ok: false, error: 'bad_status' };
  }
  if (!(SUPPORT_PRIORITIES as readonly string[]).includes(rawPriority)) {
    return { ok: false, error: 'bad_priority' };
  }
  return { ok: true, status: rawStatus as SupportStatus, priority: rawPriority as SupportPriority };
}
