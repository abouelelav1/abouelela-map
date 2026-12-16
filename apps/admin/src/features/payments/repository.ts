import type { SupabaseClient } from '@supabase/supabase-js';

import type { PaymentStatusFilter } from './domain/payments';

export interface AdminPaymentOrder {
  id: string;
  userId: string;
  channel: string;
  productType: string;
  productRefId: string;
  amountEgp: number;
  currency: string;
  status: string;
  externalTransactionId: string | null;
  receiptPath: string | null;
  receiptSignedUrl: string | null;
  createdAt: string;
}

export async function listPaymentOrders(
  db: SupabaseClient,
  filter: PaymentStatusFilter,
): Promise<AdminPaymentOrder[]> {
  let query = db
    .from('payment_orders')
    .select(
      'id, user_id, channel, product_type, product_ref_id, amount_egp, currency, status, external_transaction_id, receipt_url, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (filter !== 'all') {
    query = query.eq('status', filter);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  const rows: AdminPaymentOrder[] = [];
  for (const row of data) {
    let signedUrl: string | null = null;
    const receiptPath = row.receipt_url ? String(row.receipt_url) : null;
    if (receiptPath && !receiptPath.startsWith('http')) {
      const { data: signed } = await db.storage.from('payment-receipts').createSignedUrl(receiptPath, 300);
      signedUrl = signed?.signedUrl ?? null;
    }
    rows.push({
      id: String(row.id),
      userId: String(row.user_id),
      channel: String(row.channel),
      productType: String(row.product_type),
      productRefId: String(row.product_ref_id),
      amountEgp: Number(row.amount_egp ?? 0),
      currency: String(row.currency ?? 'EGP'),
      status: String(row.status),
      externalTransactionId: row.external_transaction_id ? String(row.external_transaction_id) : null,
      receiptPath,
      receiptSignedUrl: signedUrl,
      createdAt: String(row.created_at),
    });
  }
  return rows;
}

export async function approvePaymentOrder(
  db: SupabaseClient,
  orderId: string,
  externalRef: string,
  notes: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await db.rpc('approve_web_payment_order', {
    p_order_id: orderId,
    p_external_ref: externalRef,
    p_notes: notes,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function rejectPaymentOrder(
  db: SupabaseClient,
  orderId: string,
  reason: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await db.rpc('reject_web_payment_order', {
    p_order_id: orderId,
    p_reason: reason,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
