import { Ionicons } from '@expo/vector-icons';
import type { Hero, HeroCounter } from '@abouelela/shared';
import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DataSourceBadge,
  EffectivenessBar,
  EmptyState,
  ErrorState,
  HeroAvatar,
  HeroCard,
  SearchBar,
  SectionHeader,
  SkeletonBlock,
  SkeletonCard,
} from '@/components/ui';
import { useAllCounters, useCurrentGameVersion, useFeaturedHeroes, useHeroes } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const openHero = (id: string) => router.push({ pathname: '/hero/[id]', params: { id } });

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header />
        <SearchBar onPress={() => router.push('/search')} placeholder={t('search.placeholder')} />
        <GuestBanner onBrowse={() => router.push('/heroes')} />
        <QuickAccess />
        <FeaturedHeroes onOpen={openHero} />
        <TopCounters onOpen={openHero} />
        <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Header() {
  const { t } = useTranslation();
  const version = useCurrentGameVersion();
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={styles.welcome}>{t('home.welcome')}</Text>
        <Text style={styles.appName} accessibilityRole="header">
          {t('common.appName')}
        </Text>
      </View>
      {version.isPending ? (
        <SkeletonBlock width={92} height={28} rounded={radius.pill} />
      ) : version.data ? (
        <View style={styles.patchBadge} accessibilityLabel={t('home.currentPatch', { version: version.data.id })}>
          <View style={styles.patchDot} />
          <Text style={styles.patchText}>{t('home.currentPatch', { version: version.data.id })}</Text>
        </View>
      ) : null}
    </View>
  );
}

function GuestBanner({ onBrowse }: { onBrowse: () => void }) {
  const { t } = useTranslation();
  const dismissed = useSettingsStore((s) => s.guestBannerDismissed);
  const dismiss = useSettingsStore((s) => s.dismissGuestBanner);
  if (dismissed) return null;
  return (
    <View style={styles.banner}>
      <View style={styles.bannerTop}>
        <View style={styles.bannerIcon}>
          <Ionicons name="game-controller" size={22} color={colors.goldHighlight} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.bannerTitle}>{t('home.guestTitle')}</Text>
          <Text style={styles.bannerBody}>{t('home.guestBody')}</Text>
        </View>
      </View>
      <View style={styles.bannerActions}>
        <Pressable onPress={onBrowse} accessibilityRole="button" style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
          <Text style={styles.primaryBtnText}>{t('home.guestCta')}</Text>
        </Pressable>
        <Pressable onPress={dismiss} accessibilityRole="button" style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
          <Text style={styles.ghostBtnText}>{t('home.guestDismiss')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function QuickAccess() {
  const { t } = useTranslation();
  const router = useRouter();
  const tiles: { key: string; icon: IconName; color: string; title: string; desc: string; href: Href }[] = [
    { key: 'heroes', icon: 'people', color: colors.primaryHover, title: t('home.quickHeroes'), desc: t('home.quickHeroesDesc'), href: '/heroes' },
    { key: 'counters', icon: 'shield-half', color: colors.danger, title: t('home.quickCounters'), desc: t('home.quickCountersDesc'), href: '/compete' },
    { key: 'items', icon: 'cube', color: colors.gold, title: t('home.quickItems'), desc: t('home.quickItemsDesc'), href: '/explore' },
    { key: 'draft', icon: 'git-network', color: roleColors.tank, title: t('home.quickDraft'), desc: t('home.quickDraftDesc'), href: '/compete' },
  ];
  return (
    <View style={styles.section}>
      <SectionHeader title={t('home.quickAccess')} />
      <View style={styles.quickGrid}>
        {tiles.map((tile) => (
          <Pressable
            key={tile.key}
            onPress={() => router.push(tile.href)}
            accessibilityRole="button"
            accessibilityLabel={`${tile.title}, ${tile.desc}`}
            style={({ pressed }) => [styles.quickTile, { borderColor: `${tile.color}55` }, pressed && styles.pressed]}
          >
            <View style={[styles.quickIcon, { backgroundColor: `${tile.color}22` }]}>
              <Ionicons name={tile.icon} size={22} color={tile.color} />
            </View>
            <Text style={styles.quickTitle}>{tile.title}</Text>
            <Text style={styles.quickDesc} numberOfLines={1}>
              {tile.desc}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function FeaturedHeroes({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const featured = useFeaturedHeroes(6);

  let body;
  if (featured.isPending) {
    body = (
      <View style={styles.hRow}>
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} variant="hero" style={styles.featuredCard} />
        ))}
      </View>
    );
  } else if (featured.isError) {
    body = <ErrorState onRetry={() => void featured.refetch()} />;
  } else if (featured.data.length === 0) {
    body = <EmptyState icon="star-outline" title={t('common.emptyTitle')} message={t('home.noFeatured')} />;
  } else {
    body = (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {featured.data.map((hero) => (
          <HeroCard key={hero.id} hero={hero} onPress={() => onOpen(hero.id)} style={styles.featuredCard} />
        ))}
      </ScrollView>
    );
  }

  return (
    <View style={styles.section}>
      <SectionHeader
        title={t('home.featured')}
        subtitle={t('home.featuredSubtitle')}
        actionLabel={t('common.seeAll')}
        onAction={() => router.push('/heroes')}
      />
      {body}
      {featured.data?.[0] ? (
        <DataSourceBadge source={featured.data[0].dataSource} gameVersionId={featured.data[0].gameVersionId} />
      ) : null}
    </View>
  );
}

function TopCounters({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const counters = useAllCounters();
  const heroes = useHeroes();

  const top = useMemo(() => {
    if (!counters.data || !heroes.data) return [];
    const byId = new Map(heroes.data.map((h) => [h.id, h]));
    return [...counters.data]
      .sort((a, b) => b.effectiveness - a.effectiveness)
      .slice(0, 3)
      .map((c) => ({ c, hero: byId.get(c.heroId), counter: byId.get(c.counterHeroId) }))
      .filter((x): x is { c: HeroCounter; hero: Hero; counter: Hero } => Boolean(x.hero && x.counter));
  }, [counters.data, heroes.data]);

  let body;
  if (counters.isPending || heroes.isPending) {
    body = <SkeletonCard variant="detail" />;
  } else if (counters.isError || heroes.isError) {
    body = (
      <ErrorState
        onRetry={() => {
          void counters.refetch();
          void heroes.refetch();
        }}
      />
    );
  } else if (top.length === 0) {
    body = <EmptyState icon="shield-outline" title={t('common.emptyTitle')} />;
  } else {
    body = top.map(({ c, hero, counter }) => (
      <Pressable
        key={`${c.counterHeroId}-${c.heroId}`}
        onPress={() => onOpen(c.heroId)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.counterCard, pressed && styles.pressed]}
      >
        <View style={styles.counterHead}>
          <HeroAvatar hero={counter} size={40} />
          <Text style={styles.counterTitle} numberOfLines={1}>
            {t('home.counterLine', { counter: l(counter.name), hero: l(hero.name) })}
          </Text>
          <HeroAvatar hero={hero} size={40} />
        </View>
        <EffectivenessBar value={c.effectiveness} />
        <Text style={styles.counterReason} numberOfLines={2}>
          {l(c.reason)}
        </Text>
      </Pressable>
    ));
  }

  return (
    <View style={styles.section}>
      <SectionHeader title={t('home.topCounters')} subtitle={t('home.topCountersSubtitle')} accent={colors.danger} />
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  welcome: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  appName: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, letterSpacing: 0.5, textAlign: 'left' },
  patchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.goldMuted,
    borderColor: `${colors.gold}66`,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  patchDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  patchText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  banner: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  bannerTop: { flexDirection: 'row', gap: spacing.md },
  bannerIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.goldMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  bannerBody: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  bannerActions: { flexDirection: 'row', gap: spacing.sm },
  primaryBtn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 2 },
  primaryBtnText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  ghostBtn: { borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 2, borderWidth: 1, borderColor: colors.border },
  ghostBtnText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  pressed: { opacity: 0.82 },
  section: { gap: spacing.md },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  quickTile: {
    width: '48.5%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  quickIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  quickTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  quickDesc: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  hRow: { flexDirection: 'row', gap: spacing.md },
  featuredCard: { width: 136, flex: 0 },
  counterCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  counterHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  counterTitle: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'center' },
  counterReason: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
