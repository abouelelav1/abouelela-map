import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientBackground, SearchBar, SectionHeader, SkeletonBlock, StatTile } from '@/components/ui';
import { useAllCounters, useCurrentGameVersion, useHeroes, useItems } from '@/db';
import { PlayerSummaryCard } from '@/features/home/PlayerSummaryCard';
import { TopPlayersStrip } from '@/features/home/TopPlayersStrip';
import { HomeSponsoredBanner } from '@/features/partners/HomeSponsoredBanner';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';
import { competeArt, kineticArt } from '@/assets/uiArt';
import { KineticHeroShowcase } from '@/features/home/KineticHeroShowcase';
import { ChampionshipCarousel } from '@/features/home/ChampionshipCarousel';
import { Text } from '@/components/ui/AppText';

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <GradientBackground>
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header />
        <PlayerSummaryCard />
        <SearchBar onPress={() => router.push('/search')} placeholder={t('search.placeholder')} />
        <ChampionshipCarousel />
        <QuickAccess />
        <KineticHeroShowcase />
        <HomeSponsoredBanner />
        <TopPlayersStrip />
        <KpiRow />
        <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
      </ScrollView>
    </SafeAreaView>
    </GradientBackground>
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

function QuickAccess() {
  const { t } = useTranslation();
  const router = useRouter();
  // Only tools without their own tab (heroes, draft and compete have tabs; compare / LFG live in Compete).
  const tiles: { key: string; art: number; color: string; title: string; href: Href }[] = [
    { key: 'items', art: kineticArt.items, color: colors.gold, title: t('home.quickItems'), href: '/items' },
    { key: 'builds', art: kineticArt.builds, color: colors.success, title: t('home.quickBuilds'), href: '/builds' },
    { key: 'counters', art: competeArt.iconCounters, color: colors.danger, title: t('home.quickCounters'), href: '/counters' },
    { key: 'missions', art: competeArt.iconXp, color: colors.primaryHover, title: t('home.quickMissions'), href: '/missions' },
  ];
  return (
    <View style={styles.section}>
      <SectionHeader title={t('home.quickAccess')} actionLabel={t('home.allTools')} onAction={() => router.push('/explore')} />
      <View style={styles.quickRow}>
        {tiles.map((tile) => (
          <Pressable
            key={tile.key}
            onPress={() => router.push(tile.href)}
            accessibilityRole="button"
            accessibilityLabel={tile.title}
            style={({ pressed }) => [styles.quickTile, pressed && styles.pressed]}
          >
            <Image source={tile.art} style={styles.quickArt} contentFit="contain" />
            <Text style={styles.quickTitle} numberOfLines={2}>
              {tile.title}
            </Text>
          </Pressable>
        ))}
      </View>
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
  pressed: { opacity: 0.82 },
  section: { gap: spacing.md },
  quickRow: { flexDirection: 'row', gap: spacing.sm },
  quickArt: { width: 46, height: 46 },
  quickTile: {
    flex: 1,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tactical.gunmetal,
    borderColor: tactical.steel,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    gap: spacing.xs,
  },
  quickTitle: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'center', lineHeight: 18 },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
