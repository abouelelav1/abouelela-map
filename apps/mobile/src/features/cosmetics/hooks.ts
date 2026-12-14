import type { CosmeticItem } from '@abouelela/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { resolveLoadout, sortCatalogue } from '@/domain/cosmetics/catalog';
import { useAuthSession } from '@/hooks/useAuthSession';
import { getCosmeticsRepository } from '@/repositories';
import { analytics } from '@/services/analytics';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';

export const cosmeticKeys = {
  catalogue: ['cosmetics', 'catalogue'] as const,
  wallet: (userId: string | null) => ['cosmetics', 'wallet', userId] as const,
  owned: (userId: string | null) => ['cosmetics', 'owned', userId] as const,
};

export function useCosmeticsCatalogue() {
  return useQuery({
    queryKey: cosmeticKeys.catalogue,
    queryFn: async () => sortCatalogue(await getCosmeticsRepository().listCatalogue()),
    staleTime: 30 * 60 * 1000,
    networkMode: 'always',
  });
}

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

export function usePurchaseCosmetic() {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  return useMutation({
    mutationFn: async (item: CosmeticItem) => {
      analytics.track({ name: 'cosmetic_purchase_started', slug: item.slug, currency: 'coins' });
      await getCosmeticsRepository().purchaseWithCoins(item);
      analytics.track({ name: 'cosmetic_purchased', slug: item.slug });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: cosmeticKeys.wallet(userId) });
      void queryClient.invalidateQueries({ queryKey: cosmeticKeys.owned(userId) });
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
