import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { getSupabaseClient } from '@/lib/supabase';

import type { DirectProductKind, PaymentChannel } from './BillingService';

export interface WebCheckoutRequest {
  userId: string;
  productType: DirectProductKind;
  productRefId: string;
  amountEgp: number;
  channel: Extract<PaymentChannel, 'web_instapay' | 'web_vodafone_cash' | 'web_fawry'>;
}

const DEFAULT_WEB_CHECKOUT = 'https://mobapro.app/checkout';

/**
 * Google Play Payments Compliance Gate:
 * - On Google Play Android builds, external Web Checkout links for digital goods are
 *   STRICTLY disabled by default (`EXPO_PUBLIC_ALLOW_WEB_CHECKOUT` must be `'true'`).
 * - Standalone Web builds (`Platform.OS === 'web'`) always allow local Egyptian web channels
 *   (InstaPay, Vodafone Cash, Fawry).
 */
export function isWebCheckoutAllowed(): boolean {
  if (Platform.OS === 'web') return true;
  return process.env.EXPO_PUBLIC_ALLOW_WEB_CHECKOUT === 'true';
}

function getWebCheckoutBaseUrl(): string {
  const extra = Constants.expoConfig?.extra as { webCheckoutBaseUrl?: string } | undefined;
  return process.env.EXPO_PUBLIC_WEB_CHECKOUT_URL ?? extra?.webCheckoutBaseUrl ?? DEFAULT_WEB_CHECKOUT;
}

/**
 * Creates a real-money pending order in Supabase (when online) and opens the external
 * MOBA PRO web checkout page for Egyptian local payments (InstaPay / Vodafone Cash / Fawry).
 */
export async function openWebTopupCheckout(
  req: WebCheckoutRequest,
): Promise<{ ok: boolean; orderId?: string; url?: string; reason?: 'blocked_on_store_build' }> {
  if (!isWebCheckoutAllowed()) {
    return { ok: false, reason: 'blocked_on_store_build' };
  }

  let orderId: string | undefined;
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data } = await supabase
      .from('payment_orders')
      .insert({
        user_id: req.userId,
        channel: req.channel,
        product_type: req.productType,
        product_ref_id: req.productRefId,
        amount_egp: req.amountEgp,
        currency: 'EGP',
        status: 'awaiting_receipt',
      })
      .select('id')
      .single();
    if (data?.id) orderId = String(data.id);
  }

  const base = getWebCheckoutBaseUrl().replace(/\/$/, '');
  const params = new URLSearchParams({
    channel: req.channel,
    type: req.productType,
    ref: req.productRefId,
    amount: String(req.amountEgp),
    ...(orderId ? { order: orderId } : {}),
  });
  const url = `${base}?${params.toString()}`;
  const supported = await Linking.canOpenURL(url);
  if (supported) {
    await Linking.openURL(url);
  }
  return { ok: supported, orderId, url };
}
