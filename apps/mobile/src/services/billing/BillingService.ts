/**
 * MOBA PRO — Compliant Real-Money Payment Abstraction.
 *
 * Policy:
 * - Zero virtual Coins currency. All purchases are direct real-money orders (EGP / local currency).
 * - Inside the Android app: Google Play Billing handles digital items (cosmetics, Pro Pass).
 * - On the Web portal: Egyptian local channels (InstaPay, Vodafone Cash, Fawry) handle web top-ups
 *   and partner offers cleanly outside the Play Store in-app digital billing flow.
 * - Receipts are NEVER trusted on the device: every receipt / transaction reference is verified
 *   server-side in Supabase (`payment_orders`).
 */

export type BillingProvider = 'unavailable' | 'google_play' | 'web_checkout';

export type PaymentChannel =
  | 'google_play_billing'
  | 'web_instapay'
  | 'web_vodafone_cash'
  | 'web_fawry';

export type DirectProductKind =
  | 'cosmetic'
  | 'pro_pass'
  | 'tournament_entry'
  | 'partner_topup';

export interface BillingProduct {
  /** Store SKU, e.g. `cosmetic_mythic_gold` or `moba_pro_season_pass`. */
  id: string;
  kind: DirectProductKind;
  /** Localized real-money price string (e.g. "EGP 79.00"). */
  priceLabel: string;
  priceEgp: number;
  /** Cosmetic slug unlocked when `kind === 'cosmetic'`. */
  cosmeticSlug?: string;
}

export type PurchaseResult =
  | { status: 'success'; productId: string; receiptId: string; channel: PaymentChannel }
  | { status: 'pending'; productId: string; channel: PaymentChannel }
  | { status: 'redirected_web'; productId: string; url: string }
  | { status: 'cancelled' }
  | { status: 'unavailable'; reason: 'not_configured' | 'not_supported_on_platform' }
  | { status: 'error'; message: string };

export interface BillingService {
  readonly provider: BillingProvider;
  isAvailable(): Promise<boolean>;
  getProducts(ids: readonly string[]): Promise<BillingProduct[]>;
  purchase(productId: string): Promise<PurchaseResult>;
  restorePurchases(): Promise<PurchaseResult[]>;
}

/** Store product id for a cosmetic sold directly for real money via Google Play Billing. */
export const cosmeticProductId = (slug: string) => `cosmetic_${slug.replace(/-/g, '_')}`;
