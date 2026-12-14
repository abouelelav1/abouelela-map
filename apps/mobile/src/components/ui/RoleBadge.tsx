import type { HeroRole } from '@abouelela/shared';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

interface RoleBadgeProps {
  role: HeroRole;
  size?: 'sm' | 'md';
}

export function RoleBadge({ role, size = 'sm' }: RoleBadgeProps) {
  const { t } = useTranslation();
  const color = roleColors[role];
  const md = size === 'md';
  return (
    <View
      style={[styles.badge, md && styles.badgeMd, { backgroundColor: `${color}1F`, borderColor: `${color}66` }]}
      accessibilityLabel={t(`roles.${role}`)}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, md && styles.textMd, { color }]} numberOfLines={1}>
        {t(`roles.${role}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeMd: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
  text: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  textMd: { fontSize: fontSize.sm },
});
