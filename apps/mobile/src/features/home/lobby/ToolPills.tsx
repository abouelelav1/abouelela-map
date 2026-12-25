import { router, type Href } from 'expo-router';
import { ArrowLeftRight, GraduationCap, Shield, Sword, type LucideIcon } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { HOME_TOOLS, sectionOf } from '@/domain/navigation/sections';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontWeight, spacing } from '@/theme';

import { GlassBox } from './NeonFrame';

const ICONS: Record<(typeof HOME_TOOLS)[number], LucideIcon> = { academy: GraduationCap, counters: ArrowLeftRight, builds: Shield, items: Sword };

/** Four equal quick buttons in one row. */
export const ToolPills = memo(function ToolPills() {
  const { locale } = useLocale();
  return (
    <View style={styles.row}>
      {HOME_TOOLS.map((name) => {
        const section = sectionOf(name)!;
        const Icon = ICONS[name];
        return (
          <Pressable key={name} onPress={() => router.push(section.href as Href)} accessibilityRole="button" accessibilityLabel={section[locale]} style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
            <GlassBox style={styles.pill}>
              <View><Icon size={16} color={colors.goldHighlight} /></View>
              <Text style={styles.text} numberOfLines={1} adjustsFontSizeToFit>{section[locale]}</Text>
            </GlassBox>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.md },
  cell: { flex: 1 },
  pressed: { opacity: 0.8 },
  pill: { height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 5 },
  text: { flexShrink: 1, color: colors.text, fontSize: 12, fontWeight: fontWeight.bold },
});
