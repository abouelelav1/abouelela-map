import {
  mapPaymentError,
  MAX_RECEIPT_BYTES,
  paymentReceiptPath,
  validateOrderAmount,
  type LocalPaymentChannel,
  type PaymentActionError,
  type PaymentChannel,
  type PaymentOrderItem,
  type PaymentOrderStatus,
  type PaymentProductType,
} from '@/domain/payments/rules';
import { getSupabaseClient } from '@/lib/supabase';
import { isWebCheckoutAllowed } from '@/services/billing/webCheckout';

export const PAYMENT_RECEIPTS_BUCKET = 'payment-receipts';

export class PaymentActionFailure extends Error {
  constructor(readonly code: PaymentActionError) {
    super(code);
    this.name = 'PaymentActionFailure';
  }
}

export async function fetchMyPaymentOrders(userId: string | null): Promise<PaymentOrderItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from('payment_orders')
    .select('id,user_id,channel,product_type,product_ref_id,amount_egp,currency,status,external_transaction_id,receipt_url,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) throw new PaymentActionFailure(mapPaymentError(error));

  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    channel: String(r.channel) as PaymentChannel,
    productType: String(r.product_type) as PaymentProductType,
    productRefId: String(r.product_ref_id),
    amountEgp: Number(r.amount_egp ?? 0),
    currency: String(r.currency ?? 'EGP'),
    status: String(r.status ?? 'pending') as PaymentOrderStatus,
    externalTransactionId: r.external_transaction_id ? String(r.external_transaction_id) : null,
    receiptUrl: r.receipt_url ? String(r.receipt_url) : null,
    createdAt: String(r.created_at ?? ''),
  }));
}

export async function createLocalPaymentOrder(input: {
  userId: string;
  channel: LocalPaymentChannel;
  productType: PaymentProductType;
  productRefId: string;
  amountEgp: number;
}): Promise<string> {
  if (!isWebCheckoutAllowed()) {
    throw new PaymentActionFailure('blocked_on_store_build');
  }
  if (!validateOrderAmount(input.amountEgp)) {
    throw new PaymentActionFailure('bad_amount');
  }
  const supabase = getSupabaseClient();
  if (!supabase) throw new PaymentActionFailure('offline');

  const { data, error } = await supabase
    .from('payment_orders')
    .insert({
      user_id: input.userId,
      channel: input.channel,
      product_type: input.productType,
      product_ref_id: input.productRefId,
      amount_egp: input.amountEgp,
      currency: 'EGP',
      status: 'awaiting_receipt',
    })
    .select('id')
    .single();

  if (error || !data?.id) {
    throw new PaymentActionFailure(mapPaymentError(error));
  }
  return String(data.id);
}

export async function uploadPaymentReceipt(input: {
  userId: string;
  orderId: string;
  uri: string;
  mimeType?: string | null;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new PaymentActionFailure('offline');

  let body: ArrayBuffer;
  try {
    body = await (await fetch(input.uri)).arrayBuffer();
  } catch {
    throw new PaymentActionFailure('upload_failed');
  }
  if (body.byteLength > MAX_RECEIPT_BYTES) {
    throw new PaymentActionFailure('upload_failed');
  }

  const path = paymentReceiptPath(input.userId, input.orderId, input.mimeType);
  const upload = await supabase.storage
    .from(PAYMENT_RECEIPTS_BUCKET)
    .upload(path, body, { contentType: input.mimeType ?? 'image/jpeg', upsert: false });

  if (upload.error) throw new PaymentActionFailure('upload_failed');

  const { error } = await supabase
    .from('payment_orders')
    .update({ receipt_url: path, status: 'pending' })
    .eq('id', input.orderId)
    .eq('user_id', input.userId);

  if (error) throw new PaymentActionFailure(mapPaymentError(error));
}
