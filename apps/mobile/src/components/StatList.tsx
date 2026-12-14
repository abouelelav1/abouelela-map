import type { StatValue } from '@abouelela/shared';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, fontSize, fontWeight, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';

export function formatStat(stat: StatValue): string {
  const sign = stat.value > 0 ? '+' : '';
  return `${sign}${stat.value}${stat.unit === 'percent' ? '%' : ''}`;
}

export function StatList({ stats }: { stats: StatValue[] }) {
  const { t } = useTranslation();
  return (
    <View style={styles.list}>
      {stats.map((stat) => (
        <View key={stat.stat} style={styles.row}>
          <Text style={styles.label}>{t(`stats.${stat.stat}`)}</Text>
          <Text numeric style={styles.value}>{formatStat(stat)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  value: { color: colors.success, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
