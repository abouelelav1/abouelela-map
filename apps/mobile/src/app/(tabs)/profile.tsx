import Constants from 'expo-constants';
import { Gem, Store, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PlayerCard } from '@/components/cosmetics/PlayerCard';
import { CoinsPill, XpBar } from '@/components/cosmetics/WalletPills';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Screen } from '@/components/layout/Screen';
import { OfflineDataCard } from '@/components/OfflineDataCard';
import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { levelFromXp } from '@/domain/cosmetics/catalog';
import { useLoadout, useOwnedCosmetics, useWallet } from '@/features/cosmetics/hooks';
import { ProfileLinkCard } from '@/features/cosmetics/ProfileLinkCard';
import { useAuthSession } from '@/hooks/useAuthSession';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const { userId } = useAuthSession();
  const { loadout, isPending } = useLoadout();
  const wallet = useWallet();
  const owned = useOwnedCosmetics();
  const xp = wallet.data?.xpBalance ?? null;
  const coins = wallet.data?.coinsBalance ?? null;
  const signedIn = Boolean(userId);

  return (
    <Screen title={t('profile.title')} headerAccessory={signedIn ? <CoinsPill coins={coins} /> : null}>
      {isPending ? (
        <SkeletonBlock height={170} rounded={radius.xl} />
      ) : (
        <PlayerCard
          displayName={signedIn ? t('profile.player') : t('profile.guest')}
          subtitle={signedIn ? undefined : t('profile.guestBody')}
          loadout={loadout}
        />
      )}

      {signedIn ? (
        <>
          <GradientCard contentStyle={styles.xpCard}>
            <XpBar xp={xp} />
          </GradientCard>
          <View style={styles.grid}>
            <StatTile value={String(levelFromXp(xp ?? 0).level)} label={t('profile.kpiLevel')} icon="trophy" accent={colors.goldHighlight} style={styles.kpi} />
            <StatTile value={(coins ?? 0).toLocaleString('en-US')} label={t('profile.kpiCoins')} icon="cash" accent={colors.gold} style={styles.kpi} />
            <StatTile value={(xp ?? 0).toLocaleString('en-US')} label={t('profile.kpiXp')} icon="flash" accent={colors.primaryHover} style={styles.kpi} />
            <StatTile value={String(owned.data?.length ?? 0)} label={t('profile.kpiOwned')} icon="sparkles" accent={colors.success} style={styles.kpi} />
          </View>
        </>
      ) : (
        <GradientCard variant="highlight" contentStyle={styles.guest}>
          <View style={styles.guestIcon}>
            <UserRound size={22} color={colors.goldHighlight} />
          </View>
          <Text style={styles.guestText}>{t('profile.guestCta')}</Text>
        </GradientCard>
      )}

      <View style={styles.links}>
        <ProfileLinkCard href="/cosmetics" title={t('profile.shop')} description={t('profile.shopDesc')} icon={Gem} stops={['#9333EA', '#4C1D95']} />
        <ProfileLinkCard href="/stores" title={t('profile.stores')} description={t('profile.storesDesc')} icon={Store} stops={['#FBBF24', '#B45309']} />
      </View>

      <Text style={styles.section}>{t('profile.settings')}</Text>
      <GradientCard contentStyle={styles.card}>
        <Text style={styles.label}>{t('profile.language')}</Text>
        <LanguageSwitcher />
      </GradientCard>

      <OfflineDataCard />

      <Text style={styles.section}>{t('profile.about')}</Text>
      <GradientCard contentStyle={styles.card}>
        <View style={styles.between}>
          <Text style={styles.label}>{t('profile.version')}</Text>
          <Text numeric style={styles.muted}>
            {version}
          </Text>
        </View>
        <Text style={styles.muted}>{t('profile.dataNotice')}</Text>
        <Text style={styles.muted}>{t('common.disclaimer')}</Text>
      </GradientCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md },
  xpCard: { padding: spacing.md, flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpi: { flexBasis: '48%', flexGrow: 1 },
  guest: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  guestIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.5)',
  },
  guestText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  links: { gap: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'left',
  },
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
});
