import { useTranslation } from 'react-i18next';

import { FeatureLinkCard } from '@/components/layout/FeatureLinkCard';
import { Screen } from '@/components/layout/Screen';
import { colors } from '@/theme';

export default function CompeteScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('compete.title')} subtitle={t('compete.subtitle')}>
      <FeatureLinkCard title={t('compete.counters')} description={t('compete.countersDesc')} icon="shield-half" accent={colors.danger} href="/counters" />
      <FeatureLinkCard title={t('compete.draft')} description={t('compete.draftDesc')} icon="git-network" accent={colors.primary} href="/draft" />
      <FeatureLinkCard title={t('compete.compare')} description={t('compete.compareDesc')} icon="git-compare" accent={colors.gold} href="/compare" />
    </Screen>
  );
}
