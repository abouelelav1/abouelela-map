import type { CosmeticItem, OwnedCosmetic } from '@abouelela/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { RARITY_ORDER, itemState, resolveLoadout, sortCatalogue, wear, type ItemState, type Loadout } from '@/domain/cosmetics/catalog';
import { purchaseOutcome, type CosmeticPurchaseOutcome } from '@/domain/cosmetics/purchase';
import { useAuthSession } from '@/hooks/useAuthSession';
import { CosmeticsError, getCosmeticsRepository } from '@/repositories';
import { analytics } from '@/services/analytics';
import { getAdsService, type RewardedResult } from '@/services/ads';
import { cosmeticProductId, getBillingService } from '@/services/billing';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';
import { useLiveSkinTrialStore } from '@/stores/liveSkinTrialStore';

export const cosmeticKeys = {
  catalogue: ['cosmetics', 'catalogue'] as const,
  wallet: (userId: string | null) => ['cosmetics', 'wallet', userId] as const,
  owned: (userId: string | null) => ['cosmetics', 'owned', userId] as const,
  progress: (userId: string | null) => ['cosmetics', 'progress', userId] as const,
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
 * - Coins → server RPC with an idempotency key (balance and price checked in the database), then it is put on;
 * - Google Play → Play Billing, then the purchase token goes to the Edge Function, which
 *   verifies it with Google and grants the item.
 */
export function usePurchaseCosmetic() {
  const queryClient = useQueryClient();
  const clearPreview = useCosmeticPreviewStore((s) => s.clearPreview);
  const endTrial = useLiveSkinTrialStore((s) => s.setSource);
  const { userId } = useAuthSession();
  return useMutation({
    mutationFn: async (item: CosmeticItem): Promise<CosmeticPurchaseOutcome> => {
      if (!userId) throw new CosmeticsError('sign_in_required');
      if (item.priceCoins !== null) {
        analytics.track({ name: 'cosmetic_purchase_started', slug: item.slug, currency: 'coins' });
        await getCosmeticsRepository().purchaseWithCoins(item, newIdempotencyKey());
        analytics.track({ name: 'cosmetic_purchased', slug: item.slug });
        try {
          await getCosmeticsRepository().equip(item);
          analytics.track({ name: 'cosmetic_equipped', slug: item.slug });
          return 'worn';
        } catch {
          // Paid and owned all the same: the shop then offers the button.
          return 'unlocked';
        }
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
    onSuccess: async (outcome, item) => {
      if (outcome !== 'worn') return;
      // What is tried on stays until the new wardrobe is here, so the character never blinks back.
      await queryClient.invalidateQueries({ queryKey: cosmeticKeys.owned(userId) });
      clearPreview(item.type);
      if (item.type === 'skin') endTrial(null);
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

/** Puts an item on (or takes it off) on the screen at once; the server's answer then confirms or undoes it. */
function useWear(on: boolean) {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  const clearPreview = useCosmeticPreviewStore((s) => s.clearPreview);
  const key = cosmeticKeys.owned(userId);
  return useMutation({
    mutationFn: async (item: CosmeticItem) => {
      if (on) {
        await getCosmeticsRepository().equip(item);
        analytics.track({ name: 'cosmetic_equipped', slug: item.slug });
      } else await getCosmeticsRepository().unequip(item);
      return item;
    },
    onMutate: async (item) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<OwnedCosmetic[]>(key);
      if (before) queryClient.setQueryData<OwnedCosmetic[]>(key, wear(before, item, on));
      clearPreview(item.type);
      return { before };
    },
    onError: (_error, _item, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
export const useEquipCosmetic = () => useWear(true);
export const useUnequipCosmetic = () => useWear(false);

export function useUnlockProgress() {
  const { userId, ready } = useAuthSession();
  return useQuery({ queryKey: cosmeticKeys.progress(userId), queryFn: () => getCosmeticsRepository().getUnlockProgress(userId), enabled: ready });
}

/** The warrior's wardrobe: catalogue, what this player can do with each item, and what he wears. */
export function useWardrobe() {
  const { userId } = useAuthSession();
  const catalogue = useCosmeticsCatalogue();
  const owned = useOwnedCosmetics();
  const wallet = useWallet();
  const progress = useUnlockProgress();
  const coins = wallet.data?.coinsBalance ?? 0;
  const stateOf = useMemo(() => {
    const context = { owned: owned.data ?? [], progress: progress.data ?? null, coins };
    return (item: CosmeticItem): ItemState => itemState(item, context);
  }, [owned.data, progress.data, coins]);
  return {
    items: catalogue.data ?? [],
    stateOf,
    signedIn: Boolean(userId),
    isPending: catalogue.isPending || (Boolean(userId) && (owned.isPending || progress.isPending)),
    /** What the player owns or reached is unknown, so nothing may be shown as locked. */
    failed: Boolean(userId) && ((owned.isError && !owned.data) || (progress.isError && !progress.data)),
    retry: () => {
      void owned.refetch();
      void progress.refetch();
      void wallet.refetch();
    },
  };
}

/** Takes a reached item and puts it on at once. */
export function useClaimCosmetic() {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  const clearPreview = useCosmeticPreviewStore((s) => s.clearPreview);
  const catalogue = useCosmeticsCatalogue();
  const owned = useOwnedCosmetics();
  return useMutation({
    mutationFn: async (item: CosmeticItem) => {
      const worn = resolveLoadout(catalogue.data ?? [], owned.data ?? [])[item.type];
      await getCosmeticsRepository().claim(item);
      analytics.track({ name: 'cosmetic_claimed', slug: item.slug });
      // It goes on at once only when it beats what he wears. It is his even if putting it on fails.
      if (!worn || RARITY_ORDER[item.rarity] > RARITY_ORDER[worn.rarity]) await getCosmeticsRepository().equip(item).catch(() => undefined);
      return item;
    },
    onSuccess: (item) => clearPreview(item.type),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: cosmeticKeys.owned(userId) });
      void queryClient.invalidateQueries({ queryKey: cosmeticKeys.progress(userId) });
    },
  });
}

/** What another player wears. */
export function usePlayerLoadout(playerNumber: number | null) {
  const catalogue = useCosmeticsCatalogue();
  const worn = useQuery({ queryKey: ['cosmetics', 'player', playerNumber], queryFn: () => getCosmeticsRepository().getPlayerLoadout(playerNumber!), enabled: playerNumber !== null, staleTime: 60_000 });
  return useMemo(() => {
    const items = (catalogue.data ?? []).filter((i) => worn.data?.includes(i.id));
    return Object.fromEntries(items.map((i) => [i.type, i])) as Loadout;
  }, [catalogue.data, worn.data]);
}
