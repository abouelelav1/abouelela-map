import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const admin = join(root, 'apps', 'admin');
const mobile = join(root, 'apps', 'mobile');

function writeOut(base, relPath, content) {
  const full = join(base, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  console.log(`[ok] ${full.replace(root + '\\', '').replace(root + '/', '')}`);
}

// ===========================================================================
// PART A: MOBILE PAYMENTS DOMAIN & UNIT TESTS
// ===========================================================================

writeOut(
  mobile,
  'src/domain/payments/rules.ts',
  `export type LocalPaymentChannel = 'web_instapay' | 'web_vodafone_cash' | 'web_fawry';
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
  return \`\${userId}/\${stamp}-\${safeOrder}.\${ext}\`;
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
`,
);

writeOut(
  mobile,
  'src/domain/payments/__tests__/rules.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canUploadReceipt,
  paymentReceiptPath,
  validateOrderAmount,
} from '../rules';

describe('mobile payments domain rules', () => {
  it('builds private storage paths scoped to userId', () => {
    const uid = '13dafbaa-42e0-4cff-bfc1-3c0f62ba6644';
    const path = paymentReceiptPath(uid, 'ord-123', 'image/png', new Date('2026-12-16T19:00:00Z'));
    assert.equal(path.startsWith(\`\${uid}/\`), true);
    assert.equal(path.endsWith('.png'), true);
  });

  it('validates receipt upload eligibility and order amounts', () => {
    assert.equal(canUploadReceipt('awaiting_receipt'), true);
    assert.equal(canUploadReceipt('rejected'), true);
    assert.equal(canUploadReceipt('completed'), false);
    assert.equal(canUploadReceipt('pending'), false);

    assert.equal(validateOrderAmount(150), true);
    assert.equal(validateOrderAmount(0), false);
    assert.equal(validateOrderAmount(-10), false);
    assert.equal(validateOrderAmount(999999), false);
  });
});
`,
);

// ===========================================================================
// PART B: MOBILE PAYMENT ORDERS SERVICE
// ===========================================================================

writeOut(
  mobile,
  'src/services/billing/paymentOrdersService.ts',
  `import {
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
`,
);

// ===========================================================================
// PART C: MOBILE PAYMENTS & RECEIPTS SCREEN (/payments)
// ===========================================================================

writeOut(
  mobile,
  'src/app/payments/index.tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Camera, CheckCircle2, CreditCard, ShieldCheck, Upload } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  canUploadReceipt,
  LOCAL_CHANNEL_INFO,
  LOCAL_PAYMENT_CHANNELS,
  PAYMENT_PRESETS,
  PAYMENT_STATUS_LABELS,
  type LocalPaymentChannel,
  type PaymentActionError,
  type PaymentOrderStatus,
} from '@/domain/payments/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  createLocalPaymentOrder,
  fetchMyPaymentOrders,
  PaymentActionFailure,
  uploadPaymentReceipt,
} from '@/services/billing/paymentOrdersService';
import { isWebCheckoutAllowed } from '@/services/billing/webCheckout';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const ERRORS: Record<PaymentActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت لتنفيذ العملية.', en: 'Internet connection is required.' },
  signed_out: { ar: 'سجل الدخول أولاً لإدارة مدفوعاتك.', en: 'Sign in first to manage payments.' },
  blocked_on_store_build: {
    ar: 'الدفع الخارجي متاح عبر بوابة الويب فقط (حسب سياسة Google Play).',
    en: 'Local web checkout is available on the web portal (Google Play policy).',
  },
  bad_amount: { ar: 'المبلغ غير صالح.', en: 'Invalid amount.' },
  bad_product: { ar: 'المنتج غير صالح.', en: 'Invalid product.' },
  upload_failed: { ar: 'فشل رفع صورة الإيصال (الحد الأقصى 5 ميجا).', en: 'Receipt upload failed (max 5 MB).' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مجدداً.', en: 'Unexpected error. Please try again.' },
};

function statusTone(status: PaymentOrderStatus): { fg: string; bg: string } {
  switch (status) {
    case 'completed':
    case 'verified':
      return { fg: colors.success, bg: colors.successMuted };
    case 'awaiting_receipt':
      return { fg: colors.goldHighlight, bg: colors.goldMuted };
    case 'pending':
      return { fg: colors.primaryHover, bg: colors.primaryMuted };
    default:
      return { fg: colors.danger, bg: colors.dangerMuted };
  }
}

export default function PaymentsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [channel, setChannel] = useState<LocalPaymentChannel>('web_instapay');
  const [presetIdx, setPresetIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const webAllowed = isWebCheckoutAllowed();

  const query = useQuery({
    queryKey: ['payments', 'orders', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchMyPaymentOrders(userId),
  });

  const orders = query.data ?? [];
  const selectedPreset = PAYMENT_PRESETS[presetIdx] ?? PAYMENT_PRESETS[0]!;

  const showError = (err: unknown) => {
    const code: PaymentActionError = err instanceof PaymentActionFailure ? err.code : 'unknown';
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
  };

  const handleCreateOrder = async () => {
    if (!userId) {
      router.push('/auth/login' as Href);
      return;
    }
    setBusy(true);
    try {
      await createLocalPaymentOrder({
        userId,
        channel,
        productType: selectedPreset.productType,
        productRefId: selectedPreset.productRefId,
        amountEgp: selectedPreset.amountEgp,
      });
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.invalidateQueries({ queryKey: ['payments', 'orders'] });
      Alert.alert(
        tx({ ar: 'تم إنشاء الطلب', en: 'Order Created' }),
        tx({
          ar: 'اضغط على زر "رفع صورة الإيصال" في الطلب بالأسفل بعد إتمام التحويل لمراجعته فوراً.',
          en: 'Tap "Upload Receipt" on your new order below after completing your transfer.',
        }),
      );
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadReceipt = async (orderId: string) => {
    if (!userId) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        tx({ ar: 'إذن الصور مطلوب', en: 'Photo access required' }),
        tx({ ar: 'اسمح للتطبيق باختيار صورة إيصال التحويل.', en: 'Allow photo access to upload your payment receipt.' }),
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
      exif: false,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;

    setUploadingId(orderId);
    try {
      await uploadPaymentReceipt({
        userId,
        orderId,
        uri: asset.uri,
        mimeType: asset.mimeType,
      });
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.invalidateQueries({ queryKey: ['payments', 'orders'] });
      Alert.alert(
        tx({ ar: 'تم رفع الإيصال ✓', en: 'Receipt Uploaded ✓' }),
        tx({
          ar: 'طلبك الآن قيد المراجعة من إدارة MOBA PRO وسيصلك إشعار فور الاعتماد.',
          en: 'Your receipt is now under review. You will receive a notification once approved.',
        }),
      );
    } catch (e) {
      showError(e);
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'المدفوعات والإيصالات' : 'Payments & Receipts'}
            subtitle={isAr ? 'دفع مباشر بالجنيه المصري (InstaPay / Vodafone Cash / Fawry)' : 'Direct EGP checkout (InstaPay / Vodafone Cash / Fawry)'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.iconWrap}>
                <CreditCard size={20} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'بوابة الدفع المحلية MOBA PRO' : 'MOBA PRO Local Checkout'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'جميع المدفوعات مباشرة بدون عملات افتراضية، مع مراجعة سريعة وإشعار فوري.'
                    : 'Direct real-money orders with fast admin review & instant notifications.'}
                </Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول لعرض طلباتك' : 'Sign in to view orders'}
                variant="gold"
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : webAllowed ? (
              <View style={styles.formBox}>
                <Text style={styles.label}>{isAr ? 'اختر الباقة / المنتج:' : 'Select Item:'}</Text>
                <View style={styles.chipsWrap}>
                  {PAYMENT_PRESETS.map((p, i) => {
                    const active = i === presetIdx;
                    return (
                      <Pressable
                        key={p.productRefId}
                        onPress={() => setPresetIdx(i)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {isAr ? p.ar : p.en} ({p.amountEgp} EGP)
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>{isAr ? 'وسيلة الدفع:' : 'Payment Channel:'}</Text>
                <View style={styles.chipsWrap}>
                  {LOCAL_PAYMENT_CHANNELS.map((ch) => {
                    const active = ch === channel;
                    return (
                      <Pressable
                        key={ch}
                        onPress={() => setChannel(ch)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {isAr ? LOCAL_CHANNEL_INFO[ch].ar : LOCAL_CHANNEL_INFO[ch].en}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.hint}>
                  {isAr ? LOCAL_CHANNEL_INFO[channel].hintAr : LOCAL_CHANNEL_INFO[channel].hintEn}
                </Text>

                <GradientButton
                  label={
                    busy
                      ? isAr ? 'جاري إنشاء الطلب...' : 'Creating Order...'
                      : isAr
                        ? \`إنشاء طلب دفع (\${selectedPreset.amountEgp} جنيه)\`
                        : \`Create Order (\${selectedPreset.amountEgp} EGP)\`
                  }
                  variant="gold"
                  disabled={busy}
                  onPress={() => void handleCreateOrder()}
                />
              </View>
            ) : (
              <View style={styles.policyBox}>
                <ShieldCheck size={16} color={colors.goldHighlight} />
                <Text style={styles.policyText}>
                  {isAr
                    ? 'يمكنك هنا متابعة طلباتك ورفع إيصالات الدفع لطلبات بوابة الويب الخاصة بك.'
                    : 'Track your orders and upload receipts for your web checkout orders below.'}
                </Text>
              </View>
            )}
          </GradientCard>

          {userId ? (
            <>
              <Text style={styles.sectionTitle}>
                {isAr ? \`سجل طلبات الدفع (\${orders.length})\` : \`My Payment Orders (\${orders.length})\`}
              </Text>
              {query.isPending ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color={colors.goldHighlight} />
                </View>
              ) : orders.length === 0 ? (
                <GradientCard contentStyle={styles.centerBox}>
                  <Upload size={28} color={colors.textSecondary} />
                  <Text style={styles.muted}>
                    {isAr ? 'لا توجد طلبات دفع مسجلة على حسابك بعد.' : 'No payment orders on your account yet.'}
                  </Text>
                </GradientCard>
              ) : (
                orders.map((order, idx) => {
                  const badge = statusTone(order.status);
                  const canUpload = canUploadReceipt(order.status);
                  const isUploading = uploadingId === order.id;
                  return (
                    <Animated.View key={order.id} entering={FadeInDown.delay(idx * 35).duration(220)}>
                      <GradientCard contentStyle={styles.orderCard}>
                        <View style={styles.orderHead}>
                          <Text numeric style={styles.amountText}>
                            {order.amountEgp} {order.currency}
                          </Text>
                          <View style={[styles.statusPill, { backgroundColor: badge.bg, borderColor: badge.fg }]}>
                            <Text style={[styles.statusText, { color: badge.fg }]}>
                              {tx(PAYMENT_STATUS_LABELS[order.status])}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.orderMeta}>
                          {order.productRefId} • {order.channel}
                        </Text>
                        <Text style={styles.orderDate}>
                          #{order.id.slice(0, 8)} • {new Date(order.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-GB')}
                        </Text>

                        {canUpload ? (
                          <Pressable
                            onPress={() => void handleUploadReceipt(order.id)}
                            disabled={isUploading}
                            style={styles.uploadBtn}
                          >
                            <Camera size={15} color={colors.background} />
                            <Text style={styles.uploadBtnText}>
                              {isUploading
                                ? isAr ? 'جاري رفع الإيصال...' : 'Uploading Receipt...'
                                : isAr ? 'رفع صورة إيصال التحويل' : 'Upload Transfer Receipt'}
                            </Text>
                          </Pressable>
                        ) : order.status === 'completed' ? (
                          <View style={styles.doneRow}>
                            <CheckCircle2 size={14} color={colors.success} />
                            <Text style={styles.doneText}>
                              {isAr ? 'تم اعتماد الطلب وتفعيله بنجاح' : 'Order verified & activated'}
                            </Text>
                          </View>
                        ) : null}
                      </GradientCard>
                    </Animated.View>
                  );
                })
              )}
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  formBox: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primaryMuted, borderColor: colors.goldHighlight },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.goldHighlight },
  hint: { color: colors.goldHighlight, fontSize: fontSize.xs, textAlign: 'left' },
  policyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.4)',
  },
  policyText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left', marginTop: spacing.xs },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  orderCard: { padding: spacing.lg, gap: 6 },
  orderHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amountText: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  statusPill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1 },
  statusText: { fontSize: 11, fontWeight: fontWeight.black },
  orderMeta: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  orderDate: { color: colors.textMuted, fontSize: 11, textAlign: 'left' },
  uploadBtn: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.goldHighlight,
  },
  uploadBtnText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  doneText: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
});
`,
);

// Wire /payments into Mobile _layout.tsx & compete.tsx
const mobLayoutPath = join(mobile, 'src/app/_layout.tsx');
if (existsSync(mobLayoutPath)) {
  const txt = readFileSync(mobLayoutPath, 'utf8');
  if (!txt.includes('name="payments/index"')) {
    writeFileSync(
      mobLayoutPath,
      txt.replace(
        `<Stack.Screen name="notifications/index" options={{ animation: 'slide_from_right' }} />`,
        `<Stack.Screen name="notifications/index" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="payments/index" options={{ animation: 'slide_from_right' }} />`,
      ),
      'utf8',
    );
    console.log('[ok] apps/mobile/src/app/_layout.tsx updated');
  }
}

const competePath = join(mobile, 'src/app/(tabs)/compete.tsx');
if (existsSync(competePath)) {
  const txt = readFileSync(competePath, 'utf8');
  if (!txt.includes("'/payments'")) {
    const updated = txt.replace(
      /(onPress=\{\(\) => router\.push\('\/notifications' as Href\)\}\s*\/>)/,
      `$1
            <GradientButton
              label={isAr ? 'المدفوعات والإيصالات (InstaPay)' : 'Payments & Receipts'}
              variant="primary"
              onPress={() => router.push('/payments' as Href)}
            />`,
    );
    writeFileSync(competePath, updated, 'utf8');
    console.log('[ok] apps/mobile/src/app/(tabs)/compete.tsx updated');
  }
}

// ===========================================================================
// PART D: ADMIN PAYMENT NOTIFICATION PAYLOADS
// ===========================================================================
const notifDomainPath = join(admin, 'src/features/notifications/domain/notifications.ts');
if (existsSync(notifDomainPath)) {
  const txt = readFileSync(notifDomainPath, 'utf8');
  if (!txt.includes('paymentApprovedPayload')) {
    const extra = `
export function paymentApprovedPayload(amountEgp: number): NotificationPayload {
  return {
    kind: 'payment_approved',
    title: { ar: 'تم اعتماد الدفع بنجاح ✓', en: 'Payment Approved ✓' },
    body: {
      ar: \`تم تأكيد طلب الدفع بقيمة \${amountEgp} جنيه وتفعيل منتجك على حسابك.\`,
      en: \`Your \${amountEgp} EGP payment has been verified and activated.\`,
    },
    route: '/payments',
  };
}

export function paymentRejectedPayload(reason: string): NotificationPayload {
  return {
    kind: 'payment_rejected',
    title: { ar: 'تحديث بخصوص إيصال الدفع', en: 'Payment Receipt Update' },
    body: {
      ar: \`لم يتم قبول الإيصال: \${reason}. يمكنك إعادة رفع إيصال واضح.\`,
      en: \`Receipt was not approved: \${reason}. You can upload a clear receipt again.\`,
    },
    route: '/payments',
  };
}
`;
    writeFileSync(notifDomainPath, txt + extra, 'utf8');
    console.log('[ok] apps/admin/src/features/notifications/domain/notifications.ts updated');
  }
}

console.log('\n=== [1/2] Testing & Typechecking Admin ===');
execSync('npm --prefix apps/admin test', { stdio: 'inherit' });
execSync('npm --prefix apps/admin run typecheck', { stdio: 'inherit' });

console.log('\n=== [2/2] Testing & Typechecking Mobile ===');
execSync('npm --prefix apps/mobile test', { stdio: 'inherit' });
execSync('npm --prefix apps/mobile run typecheck', { stdio: 'inherit' });

console.log('\nTASK 6 COMPLETE! Local EGP Payments, Receipt Upload & Store Policy Gate are green.');