export const PAYMENT_STATUSES = ['awaiting_receipt', 'pending', 'completed', 'rejected'] as const;
export type PaymentStatusFilter = (typeof PAYMENT_STATUSES)[number] | 'all';

export const REJECT_MIN = 5;
export const REJECT_MAX = 300;
export const NOTES_MAX = 300;

export function parseStatusFilter(raw: string | undefined): PaymentStatusFilter {
  if (!raw || raw === 'all') return 'all';
  return (PAYMENT_STATUSES as readonly string[]).includes(raw) ? (raw as PaymentStatusFilter) : 'awaiting_receipt';
}

export function validateExternalRef(raw: string): { ok: true; ref: string } | { ok: false; error: 'bad_ref' } {
  const ref = raw.trim();
  if (ref.length < 4 || ref.length > 120) return { ok: false, error: 'bad_ref' };
  return { ok: true, ref };
}

export function validateRejectReason(raw: string): { ok: true; reason: string } | { ok: false; error: 'bad_reason' } {
  const reason = raw.trim();
  if (reason.length < REJECT_MIN || reason.length > REJECT_MAX) return { ok: false, error: 'bad_reason' };
  return { ok: true, reason };
}
