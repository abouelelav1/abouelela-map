/**
 * MOBA PRO — payment abstraction (Google Play policy, owner decision 2026-12-16).
 *
 * - Coins are earned only (never sold). Digital goods (cosmetics, Pro Pass) are bought for real money ONLY
 *   through Google Play Billing inside the Android app. No web / wallet / transfer checkout.
 * - The device never grants anything: after a successful Play purchase the app sends the
 *   purchase token to the `verify-google-play-receipt` Edge Function, which checks it with
 *   Google and calls `complete_google_play_order` with the service role.
 * - Partner-store offers (top-ups, gear) are links to the partner's own channels; MOBA PRO does
 *   not take payments for them.
 */

export type BillingProvider = 'unavailable' | 'google_play';

export type DirectProductKind = 'cosmetic' | 'pro_pass';

export interface BillingProduct {
  /** Play Console product id, e.g. `cosmetic_mythic_gold` or `moba_pro_pass`. */
  id: string;
  kind: DirectProductKind;
  /** Localized price string from Google Play (e.g. "EGP 79.00"). */
  priceLabel: string;
  /** Cosmetic slug unlocked when `kind === 'cosmetic'`. */
  cosmeticSlug?: string;
}

export type PurchaseResult =
  | { status: 'success'; productId: string; purchaseToken: string; orderId: string | null }
  | { status: 'pending'; productId: string; purchaseToken: string }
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

/** Play Console product id for a cosmetic (`mythic-gold` → `cosmetic_mythic_gold`). */
export const cosmeticProductId = (slug: string) => `cosmetic_${slug.replace(/-/g, '_')}`;

/** Play Console product id of the seasonal Pro Pass. */
export const PRO_PASS_PRODUCT_ID = 'moba_pro_pass';
