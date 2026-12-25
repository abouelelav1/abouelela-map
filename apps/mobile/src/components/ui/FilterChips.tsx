import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';
import { Text } from './AppText';

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  /** Accent used when selected (defaults to gold). */
  color?: string;
}

interface FilterChipsProps<T extends string> {
  options: FilterOption<T>[];
  selected: readonly T[];
  onChange: (next: T[]) => void;
  /** Allow several chips at once (default) or behave like a radio group. */
  multiple?: boolean;
  /** Optional "All" chip that clears the selection. */
  allLabel?: string;
  accessibilityLabel?: string;
}

export function FilterChips<T extends string>({
  options,
  selected,
  onChange,
  multiple = true,
  allLabel,
  accessibilityLabel,
}: FilterChipsProps<T>) {
  const toggle = (value: T) => {
    const isOn = selected.includes(value);
    if (multiple) onChange(isOn ? selected.filter((v) => v !== value) : [...selected, value]);
    else onChange(isOn && allLabel ? [] : [value]);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel={accessibilityLabel}
    >
      {allLabel ? <Chip label={allLabel} selected={selected.length === 0} onPress={() => onChange([])} /> : null}
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          color={option.color}
          selected={selected.includes(option.value)}
          onPress={() => toggle(option.value)}
        />
      ))}
      <View style={styles.endSpacer} />
    </ScrollView>
  );
}

function Chip({ label, selected, color = tactical.goldEdge, onPress }: { label: string; selected: boolean; color?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.chip,
        selected && { borderColor: color },
        pressed && styles.pressed,
      ]}
    >
      {selected ? (
        <LinearGradient
          colors={[`${color}66`, `${color}1A`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <Text style={[styles.label, selected && { color: colors.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.xxs },
  chip: {
    borderWidth: 1,
    borderColor: tactical.steel,
    backgroundColor: tactical.gunmetal,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.8 },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  endSpacer: { width: spacing.xs },
});
