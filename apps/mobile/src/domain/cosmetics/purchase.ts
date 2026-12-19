import type { PurchaseResult } from '@/services/billing/BillingService';

/** What the shop shows after a Google Play purchase attempt. */
export type CosmeticPurchaseOutcome =
  | 'unlocked' // Coins purchase finished on the server
  | 'verifying' // paid; the server is checking the purchase token with Google
  | 'cancelled'
  | 'store_unavailable' // Play Billing not wired yet / not on Android
  | 'failed';

/** Maps the billing adapter result onto a shop outcome. Never grants anything locally. */
export function purchaseOutcome(result: PurchaseResult, registered: boolean): CosmeticPurchaseOutcome {
  switch (result.status) {
    case 'success':
    case 'pending':
      return registered ? 'verifying' : 'failed';
    case 'cancelled':
      return 'cancelled';
    case 'unavailable':
      return 'store_unavailable';
    default:
      return 'failed';
  }
}
