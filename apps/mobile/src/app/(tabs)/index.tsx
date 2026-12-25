import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientBackground, SectionHeader } from '@/components/ui';
import { HudIconButton } from '@/components/ui/HudIconButton';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { useUnreadNotificationCount } from '@/features/home/hooks';
import { CoachHomeCard } from '@/features/home/CoachHomeCard';
import { ArcadeCard } from '@/features/home/ArcadeCard';
import { CommunityCard } from '@/features/home/CommunityCard';
import { PlayerSummaryCard } from '@/features/home/PlayerSummaryCard';
import { TopPlayersStrip } from '@/features/home/TopPlayersStrip';
import { TrainingHub } from '@/features/home/TrainingHub';
import { HomeSponsoredBanner } from '@/features/partners/HomeSponsoredBanner';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';
import { competeArt, kineticArt } from '@/assets/uiArt';
import { KineticHeroShowcase } from '@/features/home/KineticHeroShowcase';
import { ChampionshipCarousel } from '@/features/home/ChampionshipCarousel';
import { Text } from '@/components/ui/AppText';

export default function HomeScreen() {
  const { t } = useTranslation();

  return (
    <GradientBackground>
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Header />
        <PlayerSummaryCard />
        <ChampionshipCarousel />
        <CoachHomeCard />
        <ArcadeCard />
        <CommunityCard />
        <TrainingHub />
        <QuickAccess />
        <KineticHeroShowcase />
        <HomeSponsoredBanner />
        <TopPlayersStrip />
        <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
      </ScrollView>
    </SafeAreaView>
    </GradientBackground>
  );
}

function Header() {
  const { t } = useTranslation();
  const router = useRouter();
  const unread = useUnreadNotificationCount();
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={styles.welcome}>{t('home.welcome')}</Text>
        <Text style={styles.appName} accessibilityRole="header">
          {t('common.appName')}
        </Text>
      </View>
      <HudIconButton icon={competeArt.iconSearch} label={t('common.search')} onPress={() => router.push('/search')} />
      <HudIconButton icon={competeArt.iconNotifications} label={t('home.notifications')} dot={(unread.data ?? 0) > 0} onPress={() => router.push('/notifications')} />
    </View>
  );
}

function QuickAccess() {
  const { t } = useTranslation();
  const router = useRouter();
  // Game tools only: missions sit on the player card, tournaments and LFG in Compete.
  const tiles: { key: string; art: number; title: string; href: Href }[] = [
    { key: 'items', art: kineticArt.items, title: t('home.quickItems'), href: '/items' },
    { key: 'builds', art: kineticArt.builds, title: t('home.quickBuilds'), href: '/builds' },
    { key: 'counters', art: competeArt.iconCounters, title: t('home.quickCounters'), href: '/counters' },
    { key: 'compare', art: competeArt.iconCompare, title: t('home.quickCompare'), href: '/compare' },
  ];
  return (
    <View style={styles.section}>
      <SectionHeader title={t('home.quickAccess')} actionLabel={t('home.allTools')} onAction={() => router.push('/explore')} />
      <View style={styles.quickRow}>
        {tiles.map((tile) => (
          <TacticalFrame key={tile.key} cut={10} hazard={false} ornaments={false} style={styles.flex} contentStyle={styles.quickTile} onPress={() => router.push(tile.href)} accessibilityLabel={tile.title}>
            <Image source={tile.art} style={styles.quickArt} contentFit="contain" />
            <Text style={styles.quickTitle} numberOfLines={2}>
              {tile.title}
            </Text>
          </TacticalFrame>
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
  appName: { color: colors.text, fontSize: 30, lineHeight: 40, fontWeight: fontWeight.black, letterSpacing: 0.5, textAlign: 'left', textShadowColor: tactical.goldEdge, textShadowRadius: 10 },
  section: { gap: spacing.md },
  quickRow: { flexDirection: 'row', gap: spacing.sm },
  quickArt: { width: 46, height: 46 },
  quickTile: { minHeight: 100, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, paddingHorizontal: spacing.xs, gap: spacing.xs },
  quickTitle: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'center', lineHeight: 18 },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
