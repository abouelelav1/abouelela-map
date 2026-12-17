export type LocalPaymentChannel = 'web_instapay' | 'web_vodafone_cash' | 'web_fawry';
export type PaymentChannel = 'google_play_billing' | LocalPaymentChannel;
export type PaymentProductType = 'cosmetic' | 'pro_pass' | 'tournament_entry' | 'partner_topup';
export type PaymentOrderStatus =
  | 'pending'
  | 'awaiting_receipt'
  | 'verified'
  | 'completed'
  | 'rejected'
  | 'refunded';

export interface PaymentOrderItem {
  id: string;
  userId: string;
  channel: PaymentChannel;
  productType: PaymentProductType;
  productRefId: string;
  amountEgp: number;
  currency: string;
  status: PaymentOrderStatus;
  externalTransactionId: string | null;
  receiptUrl: string | null;
  createdAt: string;
}

export type PaymentActionError =
  | 'offline'
  | 'signed_out'
  | 'blocked_on_store_build'
  | 'bad_amount'
  | 'bad_product'
  | 'upload_failed'
  | 'unknown';

export const LOCAL_PAYMENT_CHANNELS: readonly LocalPaymentChannel[] = [
  'web_instapay',
  'web_vodafone_cash',
  'web_fawry',
] as const;

export const LOCAL_CHANNEL_INFO: Record<
  LocalPaymentChannel,
  { ar: string; en: string; hintAr: string; hintEn: string }
> = {
  web_instapay: {
    ar: 'إنستا باي (InstaPay)',
    en: 'InstaPay',
    hintAr: 'حوّل المبلغ عبر InstaPay ثم ارفع لقطة شاشة التحويل هنا.',
    hintEn: 'Transfer via InstaPay then upload your transfer screenshot.',
  },
  web_vodafone_cash: {
    ar: 'فودافون كاش (Vodafone Cash)',
    en: 'Vodafone Cash',
    hintAr: 'حوّل على محفظة Vodafone Cash وارفع صورة رسالة التأكيد.',
    hintEn: 'Send via Vodafone Cash wallet and upload the confirmation screenshot.',
  },
  web_fawry: {
    ar: 'فوري (Fawry)',
    en: 'Fawry',
    hintAr: 'ادفع عبر فوري وارفع صورة إيصال الدفع الواضح.',
    hintEn: 'Pay via Fawry and upload a clear photo of the receipt.',
  },
};

export const PAYMENT_STATUS_LABELS: Record<PaymentOrderStatus, { ar: string; en: string }> = {
  awaiting_receipt: { ar: 'بانتظار الإيصال', en: 'Awaiting Receipt' },
  pending: { ar: 'قيد المراجعة', en: 'Under Review' },
  verified: { ar: 'تم التحقق', en: 'Verified' },
  completed: { ar: 'مكتمل ✓', en: 'Completed ✓' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
  refunded: { ar: 'مسترد', en: 'Refunded' },
};

export const PAYMENT_PRESETS: readonly {
  productType: PaymentProductType;
  productRefId: string;
  amountEgp: number;
  ar: string;
  en: string;
}[] = [
  {
    productType: 'pro_pass',
    productRefId: 'season_pro_pass',
    amountEgp: 150,
    ar: 'بطاقة الموسم (Pro Pass)',
    en: 'Season Pro Pass',
  },
  {
    productType: 'tournament_entry',
    productRefId: 'official_tournament_ticket',
    amountEgp: 50,
    ar: 'تذكرة اشتراك بطولة رسمية',
    en: 'Official Tournament Entry',
  },
  {
    productType: 'cosmetic',
    productRefId: 'mythic_gold_border',
    amountEgp: 75,
    ar: 'إطار Mythic Gold التجميلي',
    en: 'Mythic Gold Profile Border',
  },
];

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function paymentReceiptPath(
  userId: string,
  orderId: string,
  mimeType: string | null | undefined,
  now = new Date(),
): string {
  const ext = MIME_EXT[(mimeType ?? '').toLowerCase()] ?? 'jpg';
  const stamp = now.toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z';
  const safeOrder = orderId.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 36) || 'order';
  return `${userId}/${stamp}-${safeOrder}.${ext}`;
}

export function canUploadReceipt(status: PaymentOrderStatus): boolean {
  return status === 'awaiting_receipt' || status === 'rejected';
}

export function validateOrderAmount(amountEgp: number): boolean {
  return Number.isFinite(amountEgp) && amountEgp > 0 && amountEgp <= 50000;
}

export function mapPaymentError(error: { message?: string | null } | null | undefined): PaymentActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required') || msg.includes('jwt')) return 'signed_out';
  return 'unknown';
}
