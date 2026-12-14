import type { BillingProduct, BillingService, PurchaseResult } from './BillingService';

/**
 * Used until store billing is wired at launch (and always on web). Every call resolves
 * cleanly so screens can show "coming soon" instead of crashing.
 */
export class UnavailableBillingService implements BillingService {
  readonly provider = 'unavailable' as const;

  async isAvailable(): Promise<boolean> {
    return false;
  }

  async getProducts(): Promise<BillingProduct[]> {
    return [];
  }

  async purchase(): Promise<PurchaseResult> {
    return { status: 'unavailable', reason: 'not_configured' };
  }

  async restorePurchases(): Promise<PurchaseResult[]> {
    return [];
  }
}
