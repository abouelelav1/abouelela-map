import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Screen } from '@/components/layout/Screen';
import { OfflineDataCard } from '@/components/OfflineDataCard';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen title={t('profile.title')}>
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={26} color={colors.goldHighlight} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.name}>{t('profile.guest')}</Text>
            <Text style={styles.muted}>{t('profile.guestBody')}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.section}>{t('profile.settings')}</Text>
      <View style={styles.card}>
        <Text style={styles.label}>{t('profile.language')}</Text>
        <LanguageSwitcher />
      </View>

      <OfflineDataCard />

      <Text style={styles.section}>{t('profile.about')}</Text>
      <View style={styles.card}>
        <View style={styles.between}>
          <Text style={styles.label}>{t('profile.version')}</Text>
          <Text style={styles.muted}>{version}</Text>
        </View>
        <Text style={styles.muted}>{t('profile.dataNotice')}</Text>
        <Text style={styles.muted}>{t('common.disclaimer')}</Text>
      </View>
    </Screen>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flex: { flex: 1, gap: spacing.xxs },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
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
