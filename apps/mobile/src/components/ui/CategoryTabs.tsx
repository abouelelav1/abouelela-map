import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { isRTL } from '@/lib/rtl';

import { colors, fontSize, fontWeight, gradients, spacing, tactical } from '@/theme';
import { Text } from './AppText';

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
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef(new Map<T, { x: number; width: number }>());
  const size = useRef({ view: 0, content: 0 });
  // A tab chosen from elsewhere (a slot on the character, a link) must be in sight too.
  const show = useCallback((tab: T) => {
    const at = places.current.get(tab);
    const { view, content } = size.current;
    if (!at || view === 0 || content <= view) return;
    const x = Math.min(content - view, Math.max(0, at.x - (view - at.width) / 2));
    // Browsers count a right-to-left scroll from the right, below zero.
    scroller.current?.scrollTo({ x: Platform.OS === 'web' && isRTL() ? x - (content - view) : x, animated: true });
  }, []);
  useEffect(() => show(value), [show, value]);

  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        onLayout={(e) => {
          size.current.view = e.nativeEvent.layout.width;
        }}
        onContentSizeChange={(width) => {
          size.current.content = width;
          show(value);
        }}
      >
        {tabs.map((tab) => {
          const active = tab.value === value;
          return (
            <Pressable
              key={tab.value}
              onPress={() => onChange(tab.value)}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout;
                places.current.set(tab.value, { x, width });
              }}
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
