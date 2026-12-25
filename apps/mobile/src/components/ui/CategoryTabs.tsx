import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, fontSize, fontWeight, gradients, spacing, tactical } from '@/theme';
import { Text } from './AppText';
import { useTabInSight } from './useTabInSight';

export interface CategoryTab<T extends string> {
  value: T;
  label: string;
}

interface CategoryTabsProps<T extends string> {
  tabs: CategoryTab<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

/** Segmented top tab strip with a gradient-highlighted active tab (items/hero-details layout). */
export function CategoryTabs<T extends string>({ tabs, value, onChange, accessibilityLabel }: CategoryTabsProps<T>) {
  const { strip, place } = useTabInSight(value);

  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      <ScrollView
        {...strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {tabs.map((tab) => {
          const active = tab.value === value;
          return (
            <Pressable
              key={tab.value}
              onPress={() => onChange(tab.value)}
              onLayout={place(tab.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.tab, pressed && !active && styles.pressed]}
            >
              {active ? (
                <LinearGradient colors={gradients.forgedGold} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
              ) : null}
              <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    backgroundColor: tactical.gunmetalDeep,
    borderColor: tactical.steel,
    borderWidth: 1.5,
    padding: 3,
  },
  row: { gap: 3, flexGrow: 1 },
  tab: {
    flexGrow: 1,
    minWidth: 76,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pressed: { backgroundColor: tactical.gunmetalLight },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  labelActive: { color: tactical.gunmetalDeep, fontWeight: fontWeight.bold },
});
