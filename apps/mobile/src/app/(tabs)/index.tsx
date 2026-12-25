import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientBackground } from '@/components/ui';
import { HudIconButton } from '@/components/ui/HudIconButton';
import { useUnreadNotificationCount } from '@/features/home/hooks';
import { HomeSections } from '@/features/home/HomeSections';
import { PlayerSummaryCard } from '@/features/home/PlayerSummaryCard';
import { TopPlayersStrip } from '@/features/home/TopPlayersStrip';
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
        <HomeSections />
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
      <HudIconButton icon={kineticArt.styleShop} label={t('profile.shop')} onPress={() => router.push('/cosmetics')} />
      <HudIconButton icon={competeArt.iconSearch} label={t('common.search')} onPress={() => router.push('/search')} />
      <HudIconButton icon={competeArt.iconNotifications} label={t('home.notifications')} dot={(unread.data ?? 0) > 0} onPress={() => router.push('/notifications')} />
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
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
