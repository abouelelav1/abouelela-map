import type { Hero } from '@abouelela/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { QuickViewTarget } from '@/components/QuickViewSheet';
import { EmptyState, ErrorState, GradientButton, HeroCard, SectionHeader, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { CounterDetailCard } from '@/features/counters/CounterDetailCard';
import { useCounterDetails } from '@/features/counters/hooks';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

interface CountersTabProps {
  hero: Hero;
  onOpenHero: (id: string) => void;
  onQuickView: (target: QuickViewTarget) => void;
}

export function CountersTab({ hero, onOpenHero, onQuickView }: CountersTabProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const { details, strongAgainst, isPending, isError, refetch } = useCounterDetails(hero.id);

  if (isPending) return <SkeletonList count={3} accessibilityLabel={t('common.loading')} />;
  if (isError) return <ErrorState onRetry={refetch} />;
  if (details.length === 0 && strongAgainst.length === 0) {
    return <EmptyState icon="shield-outline" title={t('heroDetail.noCounters')} />;
  }

  const name = l(hero.name);

  return (
    <View style={styles.stack}>
      {details.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('heroDetail.counteredBy')} subtitle={t('heroDetail.counteredBySubtitle', { hero: name })} accent={colors.danger} />
          {details.map((d, i) => (
            <CounterDetailCard
              key={d.entry.hero.id}
              entry={d.entry}
              skills={d.skills}
              items={d.items}
              defaultExpanded={i === 0}
              onOpenHero={onOpenHero}
              onQuickView={onQuickView}
            />
          ))}
          <GradientButton
            label={t('counters.compareWith')}
            variant="ghost"
            onPress={() => router.push({ pathname: '/compare', params: { a: hero.id, b: details[0]!.entry.hero.id } })}
          />
        </View>
      ) : null}

      {strongAgainst.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('heroDetail.strongAgainst')} subtitle={t('heroDetail.strongAgainstSubtitle', { hero: name })} accent={colors.success} />
          {strongAgainst.map(({ hero: target, counter }) => (
            <HeroCard
              key={target.id}
              hero={target}
              variant="row"
              onPress={() => onOpenHero(target.id)}
              trailing={
                <Text numeric style={styles.score}>
                  {counter.effectiveness}%
                </Text>
              }
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
  group: { gap: spacing.md },
  score: { color: colors.success, fontSize: fontSize.lg, fontWeight: fontWeight.black, minWidth: 40, textAlign: 'center' },
});
