import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, gradients, radius, shadow, spacing } from '@/theme';

interface GradientCardProps {
  children: ReactNode;
  /** `surface` = #141222 card with #2A2444 border; `highlight` = purple gradient banner card. */
  variant?: 'surface' | 'highlight';
  /** Adds the purple glow halo. */
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function GradientCard({ children, variant = 'surface', glow = false, style, contentStyle }: GradientCardProps) {
  const highlight = variant === 'highlight';
  return (
    <View style={[styles.outer, highlight ? styles.highlightBorder : styles.surfaceBorder, (glow || highlight) && shadow.glow, style]}>
      <LinearGradient
        colors={highlight ? gradients.highlight : gradients.card}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.inner, contentStyle]}
      >
        {highlight ? <View pointerEvents="none" style={styles.sheen} /> : null}
        {children}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { borderRadius: radius.lg, borderWidth: 1, backgroundColor: colors.surface },
  surfaceBorder: { borderColor: colors.border },
  highlightBorder: { borderColor: 'rgba(196,181,253,0.35)' },
  inner: { borderRadius: radius.lg - 1, padding: spacing.lg, gap: spacing.md, overflow: 'hidden' },
  sheen: {
    position: 'absolute',
    top: -60,
    end: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
});
