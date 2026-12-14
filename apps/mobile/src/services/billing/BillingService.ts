/**
 * Payment abstraction. Screens only talk to this interface; the concrete adapter is chosen at
 * launch (RevenueCat or Google Play Billing). Receipts are NEVER trusted on the device: the
 * adapter hands the receipt id to a Supabase Edge Function, which verifies it with the store
 * and then calls `credit_wallet(..., external_ref)` / `grant_cosmetic(...)` with the service
 * role. `external_ref` is unique, so a replayed receipt can never be credited twice.
 */

export type BillingProvider = 'unavailable' | 'revenuecat' | 'google_play';

export interface BillingProduct {
  /** Store product id, e.g. `coins_1200` or `cosmetic_mythic_gold`. */
  id: string;
  kind: 'coins_pack' | 'cosmetic';
  /** Localized price string from the store (e.g. "EGP 79.00"). */
  priceLabel: string;
  priceEgp: number;
  /** Coins granted by a coins pack. */
  coins?: number;
  /** Cosmetic slug unlocked by a cosmetic product. */
  cosmeticSlug?: string;
}

export type PurchaseResult =
  | { status: 'success'; productId: string; receiptId: string }
  | { status: 'pending'; productId: string }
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

/** Store product id for a cosmetic sold for real money. */
export const cosmeticProductId = (slug: string) => `cosmetic_${slug.replace(/-/g, '_')}`;
