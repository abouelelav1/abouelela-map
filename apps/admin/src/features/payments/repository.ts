import type { SupabaseClient } from '@supabase/supabase-js';

import type { PaymentStatusFilter } from './domain/payments';

export interface AdminPaymentOrder {
  id: string;
  userId: string;
  productType: string;
  productRefId: string;
  amountEgp: number;
  currency: string;
  status: string;
  googleOrderId: string | null;
  createdAt: string;
}

/** Latest Google Play orders (read-only; RLS "payment_orders: admins read"). */
export async function listPaymentOrders(
  db: SupabaseClient,
  filter: PaymentStatusFilter,
): Promise<{ ok: true; orders: AdminPaymentOrder[] } | { ok: false }> {
  let query = db
    .from('payment_orders')
    .select('id, user_id, product_type, product_ref_id, amount_egp, currency, status, external_transaction_id, created_at')
    .eq('channel', 'google_play_billing')
    .order('created_at', { ascending: false })
    .limit(100);
  if (filter !== 'all') query = query.eq('status', filter);

  const { data, error } = await query;
  if (error || !data) return { ok: false };
  return {
    ok: true,
    orders: data.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      productType: String(row.product_type),
      productRefId: String(row.product_ref_id),
      amountEgp: Number(row.amount_egp ?? 0),
      currency: String(row.currency ?? 'EGP'),
      status: String(row.status),
      googleOrderId: row.external_transaction_id ? String(row.external_transaction_id) : null,
      createdAt: String(row.created_at),
    })),
  };
}
