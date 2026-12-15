import type { Hero, HeroRatings } from '@abouelela/shared';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuickViewSheet, type QuickViewTarget } from '@/components/QuickViewSheet';
import {
  CategoryTabs,
  DataSourceBadge,
  EmptyState,
  ErrorState,
  GradientCard,
  HeroArtwork,
  RatingRing,
  RoleBadge,
  SkeletonBlock,
  SkeletonCard,
  Text,
  TierBadge,
} from '@/components/ui';
import { useHero } from '@/db';
import { BuildsTab } from '@/features/hero/BuildsTab';
import { CountersTab } from '@/features/hero/CountersTab';
import { OverviewTab } from '@/features/hero/OverviewTab';
import { heroGuideScore } from '@/features/hero/score';
import { SkillsTab } from '@/features/hero/SkillsTab';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, gradients, radius, roleColors, spacing } from '@/theme';

const TABS = ['builds', 'overview', 'skills', 'counters'] as const;
type Tab = (typeof TABS)[number];

const RATING_KEYS: (keyof HeroRatings)[] = ['offense', 'durability', 'control', 'mobility', 'support'];
const RATING_COLORS: Record<keyof HeroRatings, string> = {
  offense: colors.danger,
  durability: colors.success,
  control: '#38BDF8',
  mobility: colors.goldHighlight,
  support: '#A78BFA',
};

const BANNER_HEIGHT = 320;

const isTab = (value: unknown): value is Tab => typeof value === 'string' && (TABS as readonly string[]).includes(value);

export default function HeroDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; section?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const hero = useHero(id);
  // The guide (builds) is the default view: it is what players open a hero for.
  const [tab, setTab] = useState<Tab>(isTab(params.section) ? params.section : 'builds');
  const [quickView, setQuickView] = useState<QuickViewTarget | null>(null);

  // Navigating from one hero to another reuses the screen: reset to the requested tab.
  useEffect(() => {
    setTab(isTab(params.section) ? params.section : 'builds');
  }, [id, params.section]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/heroes'));
  const openHero = (heroId: string) => router.push({ pathname: '/hero/[id]', params: { id: heroId } });
  const changeTab = (next: Tab) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setTab(next);
  };

  const backButton = (
    <Pressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel={t('heroDetail.back')}
      hitSlop={10}
      style={[styles.backBtn, { top: insets.top + spacing.sm }]}
    >
      <BlurView tint="dark" intensity={40} style={styles.backBlur}>
        {isRTL() ? <ArrowRight size={20} color={colors.text} /> : <ArrowLeft size={20} color={colors.text} />}
      </BlurView>
    </Pressable>
  );

  if (hero.isPending) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={styles.padded}>
          <SkeletonBlock height={BANNER_HEIGHT - 60} rounded={radius.xl} />
          <SkeletonCard variant="detail" />
          <SkeletonCard variant="detail" />
        </View>
        {backButton}
      </SafeAreaView>
    );
  }

  if (hero.isError || !hero.data) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={[styles.padded, styles.centered]}>
          {hero.isError ? (
            <ErrorState onRetry={() => void hero.refetch()} />
          ) : (
            <EmptyState
              icon="help-circle-outline"
              title={t('heroDetail.notFoundTitle')}
              message={t('heroDetail.notFoundBody')}
              actionLabel={t('heroDetail.back')}
              onAction={goBack}
            />
          )}
        </View>
        {backButton}
      </SafeAreaView>
    );
  }

  const h = hero.data;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <HeroBanner hero={h} topInset={insets.top} />
        <View style={styles.body}>
          <RatingPanel hero={h} />
          <CategoryTabs
            tabs={TABS.map((value) => ({ value, label: t(`heroDetail.tabs.${value}`) }))}
            value={tab}
            onChange={changeTab}
            accessibilityLabel={t('heroDetail.heroGuide')}
          />
          <Animated.View key={tab} entering={FadeInDown.duration(260)}>
            {tab === 'builds' ? <BuildsTab hero={h} onQuickView={setQuickView} onOpenHero={openHero} /> : null}
            {tab === 'overview' ? <OverviewTab hero={h} /> : null}
            {tab === 'skills' ? <SkillsTab hero={h} /> : null}
            {tab === 'counters' ? <CountersTab hero={h} onOpenHero={openHero} onQuickView={setQuickView} /> : null}
          </Animated.View>
        </View>
      </ScrollView>
      {backButton}
      <QuickViewSheet target={quickView} onClose={() => setQuickView(null)} />
    </View>
  );
}

/** Full-bleed artwork banner fading into #09090F, with the bold title and role/lane pills below it. */
function HeroBanner({ hero, topInset }: { hero: Hero; topInset: number }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const { width } = useWindowDimensions();
  const accent = roleColors[hero.roles[0] ?? 'fighter'];
  const height = BANNER_HEIGHT + topInset;

  return (
    <View style={{ height }}>
      <HeroArtwork hero={hero} width={width} height={height} shape="banner" monogram={false} />
      <LinearGradient colors={['rgba(9,9,15,0.55)', 'rgba(9,9,15,0)']} style={styles.topShade} pointerEvents="none" />
      <LinearGradient colors={gradients.fadeToBackground} locations={[0.35, 0.72, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Animated.View entering={FadeInUp.duration(380)} style={styles.bannerText}>
        <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.guideTag}>
          <Text style={styles.guideTagText}>{t('heroDetail.heroGuide')}</Text>
        </LinearGradient>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { textShadowColor: `${accent}AA` }]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
            {l(hero.name)}
          </Text>
          <TierBadge tier={hero.tier} />
        </View>
        <Text style={styles.title}>{l(hero.title)}</Text>
        <View style={styles.pills}>
          {hero.roles.map((role) => (
            <RoleBadge key={role} role={role} size="md" />
          ))}
          {hero.lanes.map((lane) => (
            <View key={lane} style={styles.lanePill}>
              <Text style={styles.lanePillText}>{t(`lanes.${lane}`)}</Text>
            </View>
          ))}
          <View style={[styles.lanePill, styles.difficultyPill]}>
            <Text style={[styles.lanePillText, { color: colors.goldHighlight }]}>{t(`difficulty.${hero.difficulty}`)}</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

/** Rating ring (editorial score) + compact stat bars, like the rating-ring reference. */
function RatingPanel({ hero }: { hero: Hero }) {
  const { t } = useTranslation();
  return (
    <GradientCard variant="highlight" contentStyle={styles.ratingCard}>
      <View style={styles.ratingRow}>
        <RatingRing
          score={heroGuideScore(hero)}
          label={t('heroDetail.editorialScore')}
          size={136}
          innerValues={[
            { value: hero.ratings.offense ?? 0, color: RATING_COLORS.offense },
            { value: hero.ratings.durability ?? 0, color: RATING_COLORS.durability },
          ]}
        />
        <View style={styles.bars}>
          {RATING_KEYS.map((key) => (
            <View key={key} style={styles.barRow} accessible accessibilityLabel={`${t(`heroDetail.rating.${key}`)} ${hero.ratings[key] ?? 0}/100`}>
              <View style={styles.barHead}>
                <Text style={styles.barLabel} numberOfLines={1}>
                  {t(`heroDetail.rating.${key}`)}
                </Text>
                <Text numeric style={[styles.barValue, { color: RATING_COLORS[key] }]}>
                  {hero.ratings[key] ?? "—"}
                </Text>
              </View>
              <View style={styles.track}>
                <LinearGradient
                  colors={[RATING_COLORS[key], `${RATING_COLORS[key]}66`]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.fill, { width: `${hero.ratings[key] ?? "—"}%` }]}
                />
              </View>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.ratingFoot}>
        <Text style={styles.note}>{t('heroDetail.ratingsNote')}</Text>
        <DataSourceBadge source={hero.dataSource} gameVersionId={hero.gameVersionId} />
      </View>
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  padded: { padding: spacing.lg, paddingTop: 64, gap: spacing.lg },
  centered: { flex: 1, justifyContent: 'center' },
  scroll: { paddingBottom: spacing.xxxl * 2 },
  body: { paddingHorizontal: spacing.lg, gap: spacing.lg, marginTop: -spacing.sm },
  backBtn: { position: 'absolute', start: spacing.lg, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: colors.glowBorder },
  backBlur: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(9,9,15,0.45)' },
  topShade: { position: 'absolute', top: 0, start: 0, end: 0, height: 120 },
  bannerText: { position: 'absolute', start: spacing.lg, end: spacing.lg, bottom: spacing.md, gap: spacing.xs, alignItems: 'flex-start' },
  guideTag: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  guideTagText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black, letterSpacing: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'stretch' },
  name: {
    flexShrink: 1,
    color: colors.text,
    fontSize: 40,
    fontWeight: fontWeight.black,
    letterSpacing: 1,
    textAlign: 'left',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  title: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left', marginTop: -6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  lanePill: {
    backgroundColor: colors.chip,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  difficultyPill: { borderColor: 'rgba(245,158,11,0.5)' },
  lanePillText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  ratingCard: { gap: spacing.md },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  bars: { flex: 1, gap: spacing.sm },
  barRow: { gap: 3 },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barLabel: { flex: 1, color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  barValue: { fontSize: fontSize.md, fontWeight: fontWeight.bold },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.chip, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  ratingFoot: { gap: spacing.sm },
  note: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'left' },
});
