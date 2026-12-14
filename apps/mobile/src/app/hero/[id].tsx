import { Ionicons } from '@expo/vector-icons';
import type { Hero } from '@abouelela/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QuickViewSheet, type QuickViewTarget } from '@/components/QuickViewSheet';
import { DataSourceBadge, EmptyState, ErrorState, HeroAvatar, RoleBadge, SkeletonCard, TierBadge } from '@/components/ui';
import { useHero } from '@/db';
import { BuildsTab } from '@/features/hero/BuildsTab';
import { CountersTab } from '@/features/hero/CountersTab';
import { OverviewTab } from '@/features/hero/OverviewTab';
import { SkillsTab } from '@/features/hero/SkillsTab';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

const TABS = ['overview', 'skills', 'builds', 'counters'] as const;
type Tab = (typeof TABS)[number];

const isTab = (value: unknown): value is Tab => typeof value === 'string' && (TABS as readonly string[]).includes(value);

export default function HeroDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; section?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const hero = useHero(id);
  const [tab, setTab] = useState<Tab>(isTab(params.section) ? params.section : 'overview');
  const [quickView, setQuickView] = useState<QuickViewTarget | null>(null);

  // Navigating from one hero to another reuses the screen: reset to the requested tab.
  useEffect(() => {
    setTab(isTab(params.section) ? params.section : 'overview');
  }, [id, params.section]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/heroes'));
  const openHero = (heroId: string) => router.push({ pathname: '/hero/[id]', params: { id: heroId } });

  let content;
  if (hero.isPending) {
    content = (
      <View style={styles.stack}>
        <SkeletonCard variant="row" />
        <SkeletonCard variant="detail" />
        <SkeletonCard variant="detail" />
      </View>
    );
  } else if (hero.isError) {
    content = <ErrorState onRetry={() => void hero.refetch()} />;
  } else if (!hero.data) {
    content = (
      <EmptyState
        icon="help-circle-outline"
        title={t('heroDetail.notFoundTitle')}
        message={t('heroDetail.notFoundBody')}
        actionLabel={t('heroDetail.back')}
        onAction={goBack}
      />
    );
  } else {
    const h = hero.data;
    content = (
      <View style={styles.stack}>
        <HeroBanner hero={h} />
        <TabBar value={tab} onChange={setTab} />
        {tab === 'overview' ? <OverviewTab hero={h} /> : null}
        {tab === 'skills' ? <SkillsTab hero={h} /> : null}
        {tab === 'builds' ? <BuildsTab hero={h} onQuickView={setQuickView} /> : null}
        {tab === 'counters' ? <CountersTab hero={h} onOpenHero={openHero} onQuickView={setQuickView} /> : null}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={t('heroDetail.back')} hitSlop={10} style={styles.backBtn}>
          <Ionicons name={isRTL() ? 'arrow-forward' : 'arrow-back'} size={22} color={colors.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {content}
      </ScrollView>
      <QuickViewSheet target={quickView} onClose={() => setQuickView(null)} />
    </SafeAreaView>
  );
}

function HeroBanner({ hero }: { hero: Hero }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const accent = roleColors[hero.roles[0] ?? 'fighter'];
  return (
    <View style={[styles.banner, { borderColor: `${accent}66` }]}>
      <View style={[styles.glow, { backgroundColor: `${accent}22` }]} />
      <HeroAvatar hero={hero} size={88} />
      <View style={styles.bannerText}>
        <View style={styles.nameRow}>
          <Text style={styles.name} accessibilityRole="header">
            {l(hero.name)}
          </Text>
          <TierBadge tier={hero.tier} />
        </View>
        <Text style={styles.title}>{l(hero.title)}</Text>
        <View style={styles.badges}>
          {hero.roles.map((role) => (
            <RoleBadge key={role} role={role} size="md" />
          ))}
          <View style={styles.difficulty}>
            <Text style={styles.difficultyText}>{t(`difficulty.${hero.difficulty}`)}</Text>
          </View>
        </View>
        <DataSourceBadge source={hero.dataSource} gameVersionId={hero.gameVersionId} />
      </View>
    </View>
  );
}

function TabBar({ value, onChange }: { value: Tab; onChange: (tab: Tab) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.map((tab) => {
        const selected = tab === value;
        return (
          <Pressable
            key={tab}
            onPress={() => onChange(tab)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.tab, selected && styles.tabSelected]}
          >
            <Text style={[styles.tabText, selected && styles.tabTextSelected]} numberOfLines={1}>
              {t(`heroDetail.tabs.${tab}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  topBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs, flexDirection: 'row' },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxxl * 2 },
  stack: { gap: spacing.lg },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.lg,
    overflow: 'hidden',
  },
  glow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: -110, start: -60 },
  bannerText: { flex: 1, gap: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, textAlign: 'left', flexShrink: 1 },
  title: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center', marginVertical: spacing.xs },
  difficulty: { borderColor: `${colors.gold}66`, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  difficultyText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  tab: { flex: 1, paddingVertical: spacing.sm, borderRadius: radius.sm, alignItems: 'center' },
  tabSelected: { backgroundColor: colors.primary },
  tabText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  tabTextSelected: { color: colors.text },
});
