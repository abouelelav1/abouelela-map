/**
 * Google Play purchase orders (owner decision 2026-12-16: Google Play Billing only).
 * Orders are written by the `verify-google-play-receipt` Edge Function through
 * `complete_google_play_order`; the admin page is a read-only monitor.
 */
export const PAYMENT_STATUSES = ['completed', 'pending', 'rejected', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentStatusFilter = PaymentStatus | 'all';

export function parseStatusFilter(raw: string | undefined): PaymentStatusFilter {
  if (!raw || raw === 'all') return 'all';
  return (PAYMENT_STATUSES as readonly string[]).includes(raw) ? (raw as PaymentStatus) : 'all';
}

export interface PaymentSummary {
  orders: number;
  completed: number;
  revenueEgp: number;
}

/** Totals for the page header (completed orders count toward revenue). */
export function summarizeOrders(orders: readonly { status: string; amountEgp: number }[]): PaymentSummary {
  let completed = 0;
  let revenueEgp = 0;
  for (const o of orders) {
    if (o.status === 'completed') {
      completed += 1;
      revenueEgp += o.amountEgp;
    }
  }
  return { orders: orders.length, completed, revenueEgp: Math.round(revenueEgp * 100) / 100 };
}
