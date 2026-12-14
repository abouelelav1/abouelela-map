import type { HeroRole } from '@abouelela/shared';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

import { RoleIcon } from './RoleIcon';
import { Text } from './AppText';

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
      style={[styles.badge, md && styles.badgeMd, { borderColor: color }]}
      accessibilityLabel={t(`roles.${role}`)}
    >
      <RoleIcon role={role} size={md ? 16 : 12} />
      <Text style={[styles.text, md && styles.textMd]} numberOfLines={1}>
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
    backgroundColor: colors.chip,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeMd: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 1 },
  text: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  textMd: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
