import { LinearGradient } from 'expo-linear-gradient';
import { Coins, Zap } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { levelFromXp } from '@/domain/cosmetics/catalog';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

/** Gold coins pill (header of shop / profile). `null` balance = guest. */
export function CoinsPill({ coins }: { coins: number | null }) {
  const { t } = useTranslation();
  return (
    <View style={styles.pill} accessibilityLabel={t('cosmetics.coinsA11y', { count: coins ?? 0 })}>
      <LinearGradient colors={gradients.gold} style={styles.coin}>
        <Coins size={12} color={colors.background} strokeWidth={2.6} />
      </LinearGradient>
      <Text numeric style={styles.pillText}>
        {coins === null ? '—' : coins.toLocaleString('en-US')}
      </Text>
    </View>
  );
}

/** Level badge + XP progress bar. */
export function XpBar({ xp }: { xp: number | null }) {
  const { t } = useTranslation();
  const { level, progress, nextAt } = levelFromXp(xp ?? 0);
  return (
    <View style={styles.xp} accessible accessibilityLabel={t('cosmetics.levelA11y', { level, xp: xp ?? 0, next: nextAt })}>
      <View style={styles.levelRow}>
        <Zap size={12} color={colors.goldHighlight} />
        <Text numeric style={styles.level}>
          {t('cosmetics.level', { level })}
        </Text>
        <Text numeric style={styles.xpText}>
          {xp === null ? '—' : `${xp % 500}/500 XP`}
        </Text>
      </View>
      <View style={styles.track}>
        <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(4, progress * 100)}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.chip,
    borderColor: 'rgba(245,158,11,0.5)',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingStart: 3,
    paddingEnd: spacing.md,
    paddingVertical: 3,
  },
  coin: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  pillText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  xp: { flex: 1, gap: 4 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  level: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, flex: 1 },
  xpText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
