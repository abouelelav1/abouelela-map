import { LinearGradient } from 'expo-linear-gradient';
import { Zap } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { levelFromXp } from '@/domain/cosmetics/catalog';
import { colors, fontSize, fontWeight, gradients, spacing } from '@/theme';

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
  xp: { flex: 1, gap: 4 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  level: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, flex: 1 },
  xpText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
