/**
 * Rewarded ads (owner decision 2026-12-25). A player may choose to watch ads to unlock a cosmetic.
 *
 * - The phone never grants anything. Google calls our `admob-ssv` Edge Function after a full view, the
 *   function checks Google's signature, and the database counts the view.
 * - Ads are shown only when the player asks for one: no pop-ups. Pro players never need them.
 * - Content: rating G, with gambling, alcohol, dating and similar categories blocked in AdMob
 *   (RELEASE_CHECKLIST.md, "Ads").
 */
export type RewardedResult = 'watched' | 'dismissed' | 'unavailable';

export interface AdsService {
  /** True when an ad network is configured in this build. */
  isAvailable(): boolean;
  /** Shows one rewarded ad. `userId` and `cosmeticId` travel inside Google's signed callback. */
  showRewarded(context: { userId: string; cosmeticId: string }): Promise<RewardedResult>;
}
