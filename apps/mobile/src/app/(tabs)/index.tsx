import { Ionicons } from '@expo/vector-icons';
import type { Hero, HeroCounter } from '@abouelela/shared';
import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DataSourceBadge,
  EffectivenessBar,
  EmptyState,
  ErrorState,
  GlowRing,
  GradientBackground,
  GradientButton,
  GradientCard,
  HeroAvatar,
  HeroCard,
  RatingRing,
  RoleBadge,
  SearchBar,
  SectionHeader,
  SkeletonBlock,
  SkeletonCard,
  StatTile,
} from '@/components/ui';
import { useAllCounters, useCurrentGameVersion, useFeaturedHeroes, useHeroes, useItems } from '@/db';
import { heroGuideScore } from '@/features/hero/score';
import { useLocalized } from '@/hooks/useLocalized';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, gradients, radius, roleColors, spacing } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const openHero = (id: string) => router.push({ pathname: '/hero/[id]', params: { id } });

  return (
    <GradientBackground>
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header />
        <SearchBar onPress={() => router.push('/search')} placeholder={t('search.placeholder')} />
        <Spotlight onOpen={openHero} />
        <KpiRow />
        <GuestBanner onBrowse={() => router.push('/heroes')} />
        <QuickAccess />
        <FeaturedHeroes onOpen={openHero} />
        <TopCounters onOpen={openHero} />
        <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
      </ScrollView>
    </SafeAreaView>
    </GradientBackground>
  );
}

/** Featured banner card: top meta hero on the purple highlight gradient with its editorial rating ring. */
function Spotlight({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const featured = useFeaturedHeroes(6);
  const hero = featured.data?.[0];

  if (featured.isPending) return <SkeletonBlock height={188} rounded={radius.xl} />;
  if (featured.isError) return <ErrorState onRetry={() => void featured.refetch()} />;
  if (!hero) return null;

  return (
    <Pressable onPress={() => onOpen(hero.id)} accessibilityRole="button" accessibilityLabel={`${t('home.spotlight')}: ${l(hero.name)}`}>
      {({ pressed }) => (
        <GradientCard variant="highlight" style={pressed && styles.pressed} contentStyle={styles.spotlight}>
          <View style={styles.spotlightText}>
            <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.spotlightTag}>
              <Text style={styles.spotlightTagText}>{t('home.spotlight')}</Text>
            </LinearGradient>
            <Text style={styles.spotlightName} numberOfLines={1} adjustsFontSizeToFit>
              {l(hero.name)}
            </Text>
            <Text style={styles.spotlightTitle} numberOfLines={1}>
              {l(hero.title)}
            </Text>
            <View style={styles.badgeRow}>
              {hero.roles.map((role) => (
                <RoleBadge key={role} role={role} />
              ))}
            </View>
            <GradientButton label={t('home.openGuide')} variant="gold" style={styles.spotlightCta} />
          </View>
          <View style={styles.spotlightRing}>
            <RatingRing
              score={heroGuideScore(hero)}
              label={t('home.editorialScore')}
              size={118}
              innerValues={[
                { value: hero.ratings.offense, color: colors.danger },
                { value: hero.ratings.durability, color: colors.success },
              ]}
            />
          </View>
        </GradientCard>
      )}
    </Pressable>
  );
}

/** 3-column compact KPI cards with real offline dataset counts. */
function KpiRow() {
  const { t } = useTranslation();
  const heroes = useHeroes();
  const items = useItems();
  const counters = useAllCounters();
  const value = (q: { isPending: boolean; isError: boolean; data?: readonly unknown[] }) =>
    q.isPending ? '…' : q.isError || !q.data ? '—' : q.data.length;
  return (
    <View style={styles.kpiRow}>
      <StatTile value={value(heroes)} label={t('home.kpiHeroes')} icon="people" accent={colors.primaryHover} />
      <StatTile value={value(items)} label={t('home.kpiItems')} icon="cube" accent={colors.gold} />
      <StatTile value={value(counters)} label={t('home.kpiMatchups')} icon="flash" accent={colors.danger} />
    </View>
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
    <GradientCard glow contentStyle={styles.banner}>
      <View style={styles.bannerTop}>
        <GlowRing size={44} color={colors.goldHighlight} colorEnd={colors.primary}>
          <Ionicons name="game-controller" size={20} color={colors.goldHighlight} />
        </GlowRing>
        <View style={styles.flex}>
          <Text style={styles.bannerTitle}>{t('home.guestTitle')}</Text>
          <Text style={styles.bannerBody}>{t('home.guestBody')}</Text>
        </View>
      </View>
      <View style={styles.bannerActions}>
        <GradientButton label={t('home.guestCta')} onPress={onBrowse} />
        <GradientButton label={t('home.guestDismiss')} onPress={dismiss} variant="ghost" />
      </View>
    </GradientCard>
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
            <LinearGradient
              colors={[`${tile.color}2E`, 'rgba(20,18,34,0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <GlowRing size={40} color={tile.color} style={styles.quickIcon}>
              <Ionicons name={tile.icon} size={18} color={tile.color} />
            </GlowRing>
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
          <HeroAvatar hero={counter} size={40} showRoleBadge />
          <Text style={styles.counterTitle} numberOfLines={1}>
            {t('home.counterLine', { counter: l(counter.name), hero: l(hero.name) })}
          </Text>
          <HeroAvatar hero={hero} size={40} ringColor={colors.danger} />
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
  root: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  welcome: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  appName: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, letterSpacing: 0.5, textAlign: 'left' },
  spotlight: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  spotlightText: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
  spotlightTag: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  spotlightTagText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black, letterSpacing: 1, textTransform: 'uppercase' },
  spotlightName: { color: colors.text, fontSize: fontSize.display, fontWeight: fontWeight.black, letterSpacing: 0.5, textAlign: 'left' },
  spotlightTitle: { color: '#DDD6FE', fontSize: fontSize.sm, textAlign: 'left' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xxs },
  spotlightCta: { marginTop: spacing.sm },
  spotlightRing: { alignItems: 'center', justifyContent: 'center' },
  kpiRow: { flexDirection: 'row', gap: spacing.sm },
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
  banner: { gap: spacing.md },
  bannerTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  bannerTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  bannerBody: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  bannerActions: { flexDirection: 'row', gap: spacing.sm },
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
    overflow: 'hidden',
  },
  quickIcon: { marginBottom: spacing.xs },
  quickTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  quickDesc: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  hRow: { flexDirection: 'row', gap: spacing.md },
  featuredCard: { width: 136 },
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
