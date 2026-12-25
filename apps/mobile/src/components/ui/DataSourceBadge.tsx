import { Ionicons } from '@expo/vector-icons';
import type { DataSource } from '@abouelela/shared';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { isOlderData } from '@/domain/official/currentPatch';
import { useCurrentPatch } from '@/hooks/useCurrentPatch';
import { showDialog } from '@/lib/dialog';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from './AppText';

/**
 * Every piece of game knowledge shows where it came from, and the current patch, which is the same number
 * everywhere. Data collected on an earlier patch says "older data"; a tap tells which patch. Sources:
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
  const current = useCurrentPatch();
  const older = isOlderData(gameVersionId, current);
  return (
    <View style={styles.row}>
      <View style={[styles.pill, { borderColor: `${color}66`, backgroundColor: `${color}1A` }]}>
        <Ionicons name={icon} size={11} color={color} />
        <Text style={[styles.text, { color }]}>{t(`dataSource.${source}`)}</Text>
      </View>
      <View style={[styles.pill, styles.patch]}>
        <Text style={[styles.text, { color: colors.goldHighlight }]}>
          {t('common.patch')} {current}
        </Text>
      </View>
      {older ? (
        <Pressable
          onPress={() => showDialog(t('dataSource.olderTitle'), t('dataSource.olderBody', { current, version: gameVersionId }))}
          accessibilityRole="button"
          accessibilityLabel={`${t('dataSource.older')}, ${t('common.patch')} ${gameVersionId}`}
          hitSlop={10}
          style={[styles.pill, styles.older]}
        >
          <Ionicons name="information-circle-outline" size={13} color={colors.textSecondary} />
          <Text style={[styles.text, { color: colors.textSecondary }]}>{t('dataSource.older')}</Text>
        </Pressable>
      ) : null}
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
  older: { borderColor: colors.border, backgroundColor: colors.chip },
  text: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
});
