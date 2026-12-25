import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fontSize, fontWeight, spacing } from '@/theme';
import { Text } from './AppText';
import { ChamferBox } from './ChamferBox';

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
    <View style={[styles.wrap, style]} accessible accessibilityLabel={`${value} ${label}`}>
      <ChamferBox cut={10} style={styles.tile}>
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
      </ChamferBox>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  tile: {
    flexGrow: 1,
    padding: spacing.md,
    gap: spacing.xs,
    alignItems: 'center',
  },
  iconWrap: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  value: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
});
