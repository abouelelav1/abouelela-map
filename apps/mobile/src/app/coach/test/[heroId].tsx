import { router, useLocalSearchParams } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { useHeroes } from '@/db';
import { HeroTest } from '@/features/coach/HeroTest';
import { useCoachProgress } from '@/features/coach/hooks';
import { useLocale } from '@/hooks/useLocale';
import { spacing } from '@/theme';

/** The five-situation level test of one hero. */
export default function HeroTestScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { heroId } = useLocalSearchParams<{ heroId: string }>();
  const heroes = useHeroes();
  const { progress, ready } = useCoachProgress();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const hero = heroes.data?.find((h) => h.id === heroId);
  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right', 'bottom']}>
        <ScrollView ref={scroller} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={hero ? (isAr ? `اختبار ${hero.name.ar}` : `${hero.name.en} test`) : isAr ? 'اختبار البطل' : 'Hero test'} />
          {heroes.isError ? (
            <ErrorState onRetry={() => void heroes.refetch()} />
          ) : !heroes.data || !ready ? (
            <SkeletonList count={2} variant="detail" accessibilityLabel={t('common.loading')} />
          ) : hero ? (
            <HeroTest key={hero.id} hero={hero} heroes={heroes.data} past={progress.heroes[hero.id] ?? null} onTop={() => scroller.current?.scrollTo({ y: 0, animated: true })} />
          ) : (
            <EmptyState icon="help-circle-outline" title={isAr ? 'البطل ده مش موجود' : 'This hero does not exist'} actionLabel={isAr ? 'المدرب الذكي' : 'AI Coach'} onAction={() => router.replace('/coach')} />
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl, flexGrow: 1 },
});
