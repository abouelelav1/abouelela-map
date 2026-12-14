import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from './AppText';

interface StatTileProps {
  value: string | number;
  label: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  accent?: string;
  style?: StyleProp<ViewStyle>;
}

/** Compact dark KPI card (#141222 + #2A2444 border) with a tinted icon and bold value. */
export function StatTile({ value, label, icon, accent = colors.primaryHover, style }: StatTileProps) {
  return (
    <View style={[styles.tile, style]} accessible accessibilityLabel={`${value} ${label}`}>
      {icon ? (
        <View style={[styles.iconWrap, { backgroundColor: `${accent}22`, borderColor: `${accent}55` }]}>
          <Ionicons name={icon} size={14} color={accent} />
        </View>
      ) : null}
      <Text numeric style={styles.value} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    alignItems: 'center',
  },
  iconWrap: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  value: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
});
