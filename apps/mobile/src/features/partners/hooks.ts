import type { ClickSource, PlacementSlot } from '@abouelela/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { buildOfferFeed, placementsForSlot, type OfferFilters } from '@/domain/partners/offers';
import { useLocale } from '@/hooks/useLocale';
import { getPartnersRepository } from '@/repositories';
import { OfferClickTracker } from '@/services/offerClicks';

export const partnerKeys = { catalog: ['partners', 'catalog'] as const };

let tracker: OfferClickTracker | null = null;
const getTracker = () => (tracker ??= new OfferClickTracker(getPartnersRepository()));

export function usePartnersCatalog() {
  return useQuery({
    queryKey: partnerKeys.catalog,
    queryFn: async () => {
      const catalog = await getPartnersRepository().loadCatalog();
      void getTracker().flush();
      return catalog;
    },
    staleTime: 5 * 60 * 1000,
    networkMode: 'always',
  });
}

export function useOfferFeed(filters: OfferFilters) {
  const catalog = usePartnersCatalog();
  const feed = useMemo(
    () => (catalog.data ? buildOfferFeed(catalog.data.offers, catalog.data.partners, filters) : []),
    [catalog.data, filters],
  );
  return { ...catalog, feed };
}

/** The highest-priority live sponsored placement for a slot, resolved to its offer + partner. */
export function useSponsoredPlacement(slot: PlacementSlot, heroId?: string) {
  const catalog = usePartnersCatalog();
  return useMemo(() => {
    if (!catalog.data) return null;
    const [placement] = placementsForSlot(catalog.data.placements, slot, { heroId });
    if (!placement) return null;
    const partner = catalog.data.partners.find((p) => p.id === placement.partnerId);
    const offer = placement.offerId ? catalog.data.offers.find((o) => o.id === placement.offerId) : undefined;
    if (!partner) return null;
    return { placement, partner, offer: offer ?? null, sample: catalog.data.source === 'sample' };
  }, [catalog.data, slot, heroId]);
}

export function useTrackOfferClick() {
  const { locale } = useLocale();
  return (input: { offerId: string; source: ClickSource; placementId?: string | null; sample: boolean }) =>
    void getTracker().track({ ...input, placementId: input.placementId ?? null, locale });
}
