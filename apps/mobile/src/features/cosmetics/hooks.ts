import type { CosmeticItem } from '@abouelela/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { resolveLoadout, sortCatalogue } from '@/domain/cosmetics/catalog';
import { purchaseOutcome, type CosmeticPurchaseOutcome } from '@/domain/cosmetics/purchase';
import { useAuthSession } from '@/hooks/useAuthSession';
import { CosmeticsError, getCosmeticsRepository } from '@/repositories';
import { analytics } from '@/services/analytics';
import { getAdsService, type RewardedResult } from '@/services/ads';
import { cosmeticProductId, getBillingService } from '@/services/billing';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';

export const cosmeticKeys = {
  catalogue: ['cosmetics', 'catalogue'] as const,
  wallet: (userId: string | null) => ['cosmetics', 'wallet', userId] as const,
  owned: (userId: string | null) => ['cosmetics', 'owned', userId] as const,
  adViews: (userId: string | null) => ['cosmetics', 'ad-views', userId] as const,
};

export function useCosmeticsCatalogue() {
  return useQuery({
    queryKey: cosmeticKeys.catalogue,
    queryFn: async () => sortCatalogue(await getCosmeticsRepository().listCatalogue()),
    staleTime: 30 * 60 * 1000,
    networkMode: 'always',
  });
}

/** Earn-only Coins + XP (Coins are never bought). */
export function useWallet() {
  const { userId, ready } = useAuthSession();
  return useQuery({
    queryKey: cosmeticKeys.wallet(userId),
    queryFn: () => getCosmeticsRepository().getWallet(userId),
    enabled: ready,
  });
}

export function useOwnedCosmetics() {
  const { userId, ready } = useAuthSession();
  return useQuery({
    queryKey: cosmeticKeys.owned(userId),
    queryFn: () => getCosmeticsRepository().listOwned(userId),
    enabled: ready,
  });
}

/** Equipped items with live-preview overrides applied — what the profile renders right now. */
export function useLoadout() {
  const catalogue = useCosmeticsCatalogue();
  const owned = useOwnedCosmetics();
  const preview = useCosmeticPreviewStore((s) => s.preview);
  const loadout = useMemo(
    () => resolveLoadout(catalogue.data ?? [], owned.data ?? [], preview),
    [catalogue.data, owned.data, preview],
  );
  return { loadout, isPending: catalogue.isPending, hasPreview: Object.keys(preview).length > 0 };
}

/** Random key for one purchase attempt (the server refuses to charge the same key twice). */
export function newIdempotencyKey(): string {
  const rand = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8)).join('');
  return `${Date.now().toString(36)}-${rand}`.slice(0, 64);
}

/**
 * Buys a cosmetic with its single price:
 * - Coins → server RPC with an idempotency key (balance and price checked in the database);
 * - Google Play → Play Billing, then the purchase token goes to the Edge Function, which
 *   verifies it with Google and grants the item.
 */
export function usePurchaseCosmetic() {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  return useMutation({
    mutationFn: async (item: CosmeticItem): Promise<CosmeticPurchaseOutcome> => {
      if (!userId) throw new CosmeticsError('sign_in_required');
      if (item.priceCoins !== null) {
        analytics.track({ name: 'cosmetic_purchase_started', slug: item.slug, currency: 'coins' });
        await getCosmeticsRepository().purchaseWithCoins(item, newIdempotencyKey());
        analytics.track({ name: 'cosmetic_purchased', slug: item.slug });
        return 'unlocked';
      }
      const productId = cosmeticProductId(item.slug);
      analytics.track({ name: 'cosmetic_purchase_started', slug: item.slug, currency: 'egp' });
      const result = await getBillingService().purchase(productId);
      let registered = false;
      if (result.status === 'success' || result.status === 'pending') {
        await getCosmeticsRepository().verifyPlayPurchase(userId, item, { productId, purchaseToken: result.purchaseToken });
        registered = true;
        analytics.track({ name: 'cosmetic_purchased', slug: item.slug });
      }
      return purchaseOutcome(result, registered);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: cosmeticKeys.owned(userId) });
      void queryClient.invalidateQueries({ queryKey: cosmeticKeys.wallet(userId) });
    },
    onError: (error) => {
      if (error instanceof CosmeticsError && error.code === 'price_changed') void queryClient.invalidateQueries({ queryKey: cosmeticKeys.catalogue });
    },
  });
}

export function useAdViews() {
  const { userId, ready } = useAuthSession();
  return useQuery({
    queryKey: cosmeticKeys.adViews(userId),
    queryFn: () => getCosmeticsRepository().listAdViews(userId),
    enabled: ready && getAdsService().isAvailable(),
  });
}

/** Google's callback reaches the server a moment after the ad closes. */
const AD_CREDIT_DELAYS = [1500, 5000, 12000];

/** Shows a rewarded ad, then re-reads what the server counted. */
export function useWatchAd() {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  return useMutation({
    mutationFn: async (item: CosmeticItem): Promise<RewardedResult> => {
      if (!userId) throw new CosmeticsError('sign_in_required');
      const result = await getAdsService().showRewarded({ userId, cosmeticId: item.id });
      analytics.track({ name: 'rewarded_ad', slug: item.slug, result });
      return result;
    },
    onSuccess: (result) => {
      if (result !== 'watched') return;
      for (const ms of AD_CREDIT_DELAYS) {
        setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: cosmeticKeys.adViews(userId) });
          void queryClient.invalidateQueries({ queryKey: cosmeticKeys.owned(userId) });
        }, ms);
      }
    },
  });
}

export function useEquipCosmetic() {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  const clearPreview = useCosmeticPreviewStore((s) => s.clearPreview);
  return useMutation({
    mutationFn: async (item: CosmeticItem) => {
      await getCosmeticsRepository().equip(item);
      analytics.track({ name: 'cosmetic_equipped', slug: item.slug });
      return item;
    },
    onSuccess: (item) => clearPreview(item.type),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: cosmeticKeys.owned(userId) }),
  });
}
