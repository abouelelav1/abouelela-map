import { useTranslation } from 'react-i18next';

import { FeatureLinkCard } from '@/components/layout/FeatureLinkCard';
import { Screen } from '@/components/layout/Screen';
import { colors, roleColors } from '@/theme';

export default function ExploreScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('explore.title')} subtitle={t('explore.subtitle')}>
      <FeatureLinkCard title={t('explore.items')} description={t('explore.itemsDesc')} icon="cube" accent={colors.gold} href="/items" />
      <FeatureLinkCard title={t('explore.builds')} description={t('explore.buildsDesc')} icon="hammer" accent={colors.primary} href="/builds" />
      <FeatureLinkCard title={t('explore.emblems')} description={t('explore.emblemsDesc')} icon="ribbon" accent={roleColors.mage} href="/emblems" />
      <FeatureLinkCard title={t('explore.spells')} description={t('explore.spellsDesc')} icon="flash" accent={roleColors.tank} href="/spells" />
      <FeatureLinkCard title={t('profile.stores')} description={t('profile.storesDesc')} icon="storefront" accent={colors.goldHighlight} href="/stores" />
      <FeatureLinkCard title={t('profile.shop')} description={t('profile.shopDesc')} icon="diamond" accent={colors.primaryHover} href="/cosmetics" />
      <FeatureLinkCard title={t('explore.lanes')} description={t('explore.lanesDesc')} icon="map" accent={colors.success} href="/lanes" />
    </Screen>
  );
}
