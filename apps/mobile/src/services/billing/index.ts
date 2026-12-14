import type { BillingService } from './BillingService';
import { UnavailableBillingService } from './UnavailableBillingService';

export * from './BillingService';

let instance: BillingService | null = null;

/**
 * The app-wide billing adapter. At launch, return a RevenueCat / Google Play adapter here
 * when `EXPO_PUBLIC_BILLING_PROVIDER` is set; nothing else in the app changes.
 */
export function getBillingService(): BillingService {
  instance ??= new UnavailableBillingService();
  return instance;
}

/** Test hook: swap the adapter (e.g. a fake store in integration tests). */
export function setBillingService(service: BillingService): void {
  instance = service;
}
