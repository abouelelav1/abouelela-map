import type { AdsService } from './AdsService';

export * from './AdsService';

/** Until the AdMob account exists: the shop hides every ad option. */
const unavailable: AdsService = { isAvailable: () => false, showRewarded: async () => 'unavailable' };

let instance: AdsService = unavailable;

export const getAdsService = (): AdsService => instance;

/** The AdMob adapter registers itself here; tests pass a fake network. */
export function setAdsService(service: AdsService): void {
  instance = service;
}
