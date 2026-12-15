import { Ionicons } from '@expo/vector-icons';
import type { DataSource } from '@abouelela/shared';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from './AppText';

/**
 * Every piece of game knowledge shows where it came from and which patch it targets:
 * our editorial texts, player (community) content, or game facts imported from a reference pack.
 */
const SOURCE_STYLE: Record<DataSource, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  editorial: { color: colors.primaryHover, icon: 'create-outline' },
  community: { color: colors.success, icon: 'people-outline' },
  reference: { color: colors.textSecondary, icon: 'book-outline' },
};

export function DataSourceBadge({ source, gameVersionId }: { source: DataSource; gameVersionId: string }) {
  const { t } = useTranslation();
  const { color, icon } = SOURCE_STYLE[source];
  return (
    <View style={styles.row} accessibilityLabel={`${t('common.source')}: ${t(`dataSource.${source}`)}, ${t('common.patch')} ${gameVersionId}`}>
      <View style={[styles.pill, { borderColor: `${color}66`, backgroundColor: `${color}1A` }]}>
        <Ionicons name={icon} size={11} color={color} />
        <Text style={[styles.text, { color }]}>{t(`dataSource.${source}`)}</Text>
      </View>
      <View style={[styles.pill, styles.patch]}>
        <Text style={[styles.text, { color: colors.goldHighlight }]}>
          {t('common.patch')} {gameVersionId}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  patch: { borderColor: `${colors.gold}55`, backgroundColor: colors.goldMuted },
  text: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
});
