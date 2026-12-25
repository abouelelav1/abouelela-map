import { useLocalSearchParams, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { GitCompare } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useMissionPing } from '@/hooks/useMissionPing';
import { QuickViewSheet, type QuickViewTarget } from '@/components/QuickViewSheet';
import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, HeroCard, SectionHeader, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { HeroArtwork } from '@/components/ui/HeroArtwork';
import { HeroAvatar } from '@/components/ui/HeroAvatar';
import { useHero } from '@/db';
import { CounterDetailCard } from '@/features/counters/CounterDetailCard';
import { useCounterDetails } from '@/features/counters/hooks';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, gradients, radius, spacing, tactical } from '@/theme';

/** The big name starts to slide under the bar here. */
const NAMED_AT = 120;

/** Counter Heroes screen (ref 03): target hero header + ranked, expandable counters. */
export default function HeroCountersScreen() {
  const { t } = useTranslation();
  const l = useLocalized();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { heroId } = useLocalSearchParams<{ heroId: string }>();
  const hero = useHero(heroId);
  const counters = useCounterDetails(heroId);
  const [named, setNamed] = useState(false);
  const [quickView, setQuickView] = useState<QuickViewTarget | null>(null);
  useMissionPing('view_counter', hero.data?.id);
  const openHero = (id: string) => router.push({ pathname: '/hero/[id]', params: { id } });

  if (hero.isPending || counters.isPending) {
    return (
      <Shell>
        <BackHeader />
        <SkeletonList count={4} accessibilityLabel={t('common.loading')} />
      </Shell>
    );
  }
  if (hero.isError || counters.isError) {
    return (
      <Shell>
        <BackHeader />
        <ErrorState onRetry={() => (void hero.refetch(), counters.refetch())} />
      </Shell>
    );
  }
  if (!hero.data) {
    return (
      <Shell>
        <BackHeader />
        <EmptyState icon="help-circle-outline" title={t('heroDetail.notFoundTitle')} message={t('heroDetail.notFoundBody')} />
      </Shell>
    );
  }

  const target = hero.data;
  const top = counters.details.slice(0, 5);

  return (
    <GradientBackground>
      <ScrollView
        contentContainerStyle={{ paddingBottom: spacing.xxxl }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => setNamed(e.nativeEvent.contentOffset.y >= NAMED_AT)}
      >
        {/* Ref 03 header: artwork, gold HERO COUNTER tag, big name, top counters row */}
        <View style={[styles.banner, { paddingTop: insets.top + spacing.md }]}>
          <View style={StyleSheet.absoluteFill}>
            <HeroArtwork hero={target} shape="banner" monogram={false} width={width} height={380 + insets.top} />
          </View>
          <LinearGradient colors={['rgba(9,9,15,0.45)', 'rgba(9,9,15,0.2)', '#09090F']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
          <Animated.View entering={FadeInUp.duration(380)} style={styles.titleBlock}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t('counters.badge')}</Text>
            </View>
            <Text style={styles.heroName} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
              {l(target.name)}
            </Text>
          </Animated.View>
          {top.length > 0 ? (
            <View style={styles.topRow} accessibilityLabel={t('counters.topCounters')}>
              {top.map(({ entry }) => (
                <Pressable key={entry.hero.id} onPress={() => openHero(entry.hero.id)} style={styles.topCell} accessibilityRole="link">
                  <HeroAvatar hero={entry.hero} size={54} showRoleBadge />
                  <Text style={styles.topName} numberOfLines={1}>
                    {l(entry.hero.name)}
                  </Text>
                  <Text numeric style={styles.topScore}>
                    {entry.counter.effectiveness}%
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          {counters.details.length === 0 ? (
            <EmptyState icon="shield-outline" title={t('counters.noCountersTitle')} message={t('counters.noCountersBody')} />
          ) : (
            <View style={styles.group}>
              <SectionHeader
                title={t('heroDetail.counteredBy')}
                subtitle={t('counters.countersCount', { count: counters.details.length })}
                accent={colors.danger}
              />
              {counters.details.map((d, i) => (
                <Animated.View key={d.entry.hero.id} entering={FadeInDown.delay(Math.min(i, 6) * 60).duration(320)}>
                  <CounterDetailCard
                    entry={d.entry}
                    skills={d.skills}
                    items={d.items}
                    rank={i + 1}
                    defaultExpanded={i === 0}
                    onOpenHero={openHero}
                    onQuickView={setQuickView}
                  />
                </Animated.View>
              ))}
            </View>
          )}

          {counters.strongAgainst.length > 0 ? (
            <View style={styles.group}>
              <SectionHeader
                title={t('heroDetail.strongAgainst')}
                subtitle={t('heroDetail.strongAgainstSubtitle', { hero: l(target.name) })}
                accent={colors.success}
              />
              {counters.strongAgainst.map(({ hero: other, counter }) => (
                <HeroCard
                  key={other.id}
                  hero={other}
                  variant="row"
                  onPress={() => router.push({ pathname: '/counters/[heroId]', params: { heroId: other.id } })}
                  trailing={
                    <Text numeric style={styles.strongScore}>
                      {counter.effectiveness}%
                    </Text>
                  }
                />
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
      {/* Stays while the page scrolls; it turns solid and carries the name once the big name is gone. */}
      <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }, named && styles.barSolid]} pointerEvents="box-none">
        <BackHeader
          title={named ? l(target.name) : undefined}
          accessory={
            <Pressable onPress={() => router.push({ pathname: '/compare', params: { a: target.id } })} accessibilityRole="button" style={styles.compare}>
              <GitCompare size={16} color={colors.text} />
              <Text style={styles.compareText}>{t('counters.compareWith')}</Text>
            </Pressable>
          }
        />
      </View>
      <QuickViewSheet target={quickView} onClose={() => setQuickView(null)} />
    </GradientBackground>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <GradientBackground>
      <SafeAreaView style={styles.shell}>{children}</SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, padding: spacing.lg, gap: spacing.lg },
  banner: { minHeight: 360, justifyContent: 'flex-end', paddingBottom: spacing.lg, overflow: 'hidden' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  barSolid: { backgroundColor: 'rgba(9,9,15,0.97)', borderBottomWidth: 1, borderBottomColor: tactical.steel },
  compare: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(30,27,46,0.85)',
    borderWidth: 1,
    borderColor: colors.glowBorder,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  compareText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  titleBlock: { alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg },
  badge: { backgroundColor: gradients.gold[0], paddingHorizontal: spacing.md, paddingVertical: 2, borderRadius: radius.sm },
  badgeText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.black, letterSpacing: 1 },
  heroName: { color: colors.text, fontSize: 48, fontWeight: fontWeight.black, textAlign: 'center', letterSpacing: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, marginTop: spacing.md },
  topCell: { alignItems: 'center', width: 64, gap: 2 },
  topName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'center' },
  topScore: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  body: { padding: spacing.lg, gap: spacing.xl },
  group: { gap: spacing.md },
  strongScore: { color: colors.success, fontSize: fontSize.lg, fontWeight: fontWeight.bold, minWidth: 40, textAlign: 'center' },
});
