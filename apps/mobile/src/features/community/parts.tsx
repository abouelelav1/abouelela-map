import { COMMUNITY_ROLE_LABELS, type CommunityRole } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Text } from '@/components/ui/AppText';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, gradients, radius, spacing, tactical } from '@/theme';

/** YouTube's play mark: opens a YouTube video everywhere it appears. */
export function PlayMark({ width }: { width: number }) {
  return (
    <View pointerEvents="none">
      <Svg width={width} height={width * 0.7} viewBox="0 0 100 70">
        <Rect width={100} height={70} rx={17} fill="#FF0000" />
        <Path d="M40 19 L68 35 L40 51 Z" fill="#FFFFFF" />
      </Svg>
    </View>
  );
}

/** Rounded filter pills; the active one is purple with a gold rim (owner's community design). */
export function Pills<T extends string>({ items, value, onChange, label }: { items: readonly { key: T; label: string }[]; value: T; onChange: (key: T) => void; label: string }) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [places, setPlaces] = useState<Partial<Record<T, number>>>({});
  const x = places[value];
  // "See all" can choose a pill that is off screen: bring it in.
  useEffect(() => {
    if (x !== undefined && Platform.OS !== 'web') scroller.current?.scrollTo({ x: Math.max(0, x - 90), animated: true });
  }, [x, value]);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills} style={styles.pillRow} accessibilityRole="tablist" accessibilityLabel={label}>
      {items.map((item) => {
        const on = item.key === value;
        return (
          <Pressable key={item.key} onLayout={(e) => { const at = e.nativeEvent.layout.x; setPlaces((p) => (p[item.key] === at ? p : { ...p, [item.key]: at })); }} onPress={() => onChange(item.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && styles.pressed]}>
            {on ? <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
            <Text style={[styles.pillText, on && styles.pillTextOn]} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function RoleTag({ role }: { role: CommunityRole }) {
  const { locale } = useLocale();
  const plain = role === 'player';
  return (
    <View style={[styles.tag, plain && styles.tagPlain]}>
      <Text style={[styles.tagText, plain && styles.tagTextPlain]} numberOfLines={1}>
        {COMMUNITY_ROLE_LABELS[role][locale]}
      </Text>
    </View>
  );
}

/** Marks content that is only an example. */
export function SampleTag() {
  const { locale } = useLocale();
  return (
    <View style={[styles.tag, styles.sample]}>
      <Text style={[styles.tagText, styles.sampleText]}>{locale === 'ar' ? 'مثال تجريبي' : 'Sample'}</Text>
    </View>
  );
}

export function GoldTag({ children }: { children: ReactNode }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pillRow: { flexGrow: 0 },
  pills: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  pill: { minHeight: 44, minWidth: 84, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: tactical.gunmetal, overflow: 'hidden' },
  pillOn: { borderColor: colors.goldHighlight },
  pillText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pillTextOn: { color: tactical.goldBright },
  pressed: { opacity: 0.85 },
  tag: { borderWidth: 1, borderColor: tactical.goldEdge, backgroundColor: colors.goldMuted, borderRadius: 6, paddingHorizontal: spacing.sm, paddingVertical: 1, flexShrink: 1 },
  tagText: { color: colors.goldHighlight, fontSize: 12, fontWeight: fontWeight.bold },
  tagPlain: { borderColor: colors.border, backgroundColor: colors.chip },
  tagTextPlain: { color: colors.textSecondary },
  sample: { borderColor: tactical.blueTeam, backgroundColor: 'rgba(56,189,248,0.12)' },
  sampleText: { color: tactical.blueTeam },
});
