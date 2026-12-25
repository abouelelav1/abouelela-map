import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useDataInfo, useGameDataSync, type SyncResult } from '@/db';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';
import { useCurrentPatch } from '@/hooks/useCurrentPatch';

function syncMessageKey(result: SyncResult) {
  switch (result.status) {
    case 'updated':
      return 'data.updated' as const;
    case 'up-to-date':
      return 'data.upToDate' as const;
    case 'disabled':
      return 'data.syncDisabled' as const;
    case 'unsupported':
      return 'data.unsupported' as const;
    case 'error':
      return 'data.syncFailed' as const;
  }
}

/** Shows which offline dataset is installed and lets the player check for a newer one. */
export function OfflineDataCard() {
  const { t } = useTranslation();
  const info = useDataInfo();
  const sync = useGameDataSync();
  const current = useCurrentPatch();

  const rows: [string, string][] = info.data
    ? [
        [t('data.dataVersion'), `v${info.data.dataVersion}`],
        [t('data.patch'), current],
        [t('data.origin'), info.data.origin === 'remote' ? t('data.originRemote') : t('data.originBundled')],
      ]
    : [];

  const result = sync.data;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{t('data.title')}</Text>
      {info.isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.muted}>{label}</Text>
            <Text numeric style={styles.value}>{value}</Text>
          </View>
        ))
      )}
      <Pressable
        accessibilityRole="button"
        disabled={sync.isPending}
        onPress={() => sync.mutate()}
        style={({ pressed }) => [styles.button, (pressed || sync.isPending) && styles.buttonPressed]}
      >
        {sync.isPending ? <ActivityIndicator size="small" color={colors.text} /> : null}
        <Text style={styles.buttonText}>{sync.isPending ? t('data.checking') : t('data.checkUpdates')}</Text>
      </Pressable>
      {result ? (
        <Text style={[styles.muted, result.status === 'error' && styles.error]}>
          {t(syncMessageKey(result), { version: result.status === 'updated' ? result.toVersion : '' })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  value: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  error: { color: colors.danger },
  button: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldMuted,
    borderColor: colors.gold,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
  },
  buttonPressed: { opacity: 0.75 },
  buttonText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
