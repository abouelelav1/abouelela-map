import { HERO_ROLES } from '@abouelela/shared';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { colors, fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

export default function HeroesScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.heroes')}>
      <View style={styles.grid}>
        {HERO_ROLES.map((role) => (
          <View key={role} style={[styles.roleCard, { borderColor: `${roleColors[role]}66` }]}>
            <View style={[styles.dot, { backgroundColor: roleColors[role] }]} />
            <Text style={styles.roleText}>{t(`roles.${role}`)}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  roleCard: {
    flexBasis: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  roleText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
});
