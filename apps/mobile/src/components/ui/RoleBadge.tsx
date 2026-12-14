import type { HeroRole } from '@abouelela/shared';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

import { RoleIcon } from './RoleIcon';

interface RoleBadgeProps {
  role: HeroRole;
  size?: 'sm' | 'md';
}

/** Pill with the SVG role glyph + localized role name. */
export function RoleBadge({ role, size = 'sm' }: RoleBadgeProps) {
  const { t } = useTranslation();
  const color = roleColors[role];
  const md = size === 'md';
  return (
    <View
      style={[styles.badge, md && styles.badgeMd, { backgroundColor: `${color}1F`, borderColor: `${color}66` }]}
      accessibilityLabel={t(`roles.${role}`)}
    >
      <RoleIcon role={role} size={md ? 16 : 12} />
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
  badgeMd: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 1 },
  text: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  textMd: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
