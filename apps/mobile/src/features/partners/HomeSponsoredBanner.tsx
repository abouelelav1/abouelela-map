import { router } from 'expo-router';

import { FeaturedDealCard } from './FeaturedDealCard';
import { useSponsoredPlacement } from './hooks';

/**
 * Home `home_banner` placement. Renders nothing when there is no live placement or the
 * catalogue failed to load: a sponsor slot must never break or block the Home screen.
 */
export function HomeSponsoredBanner() {
  const sponsored = useSponsoredPlacement('home_banner');
  if (!sponsored) return null;
  const { placement, partner, offer } = sponsored;
  return (
    <FeaturedDealCard
      compact
      placement={placement}
      partner={partner}
      offer={offer}
      onPress={() =>
        offer
          ? router.push({ pathname: '/stores/[offerId]', params: { offerId: offer.id, source: 'home_banner', placementId: placement.id } })
          : router.push('/stores')
      }
    />
  );
}
