import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';

/** Surface card used by the hero detail sections. */
export function Card({ title, children, style, accent }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle>; accent?: string }) {
  return (
    <View style={[styles.card, style]}>
      <LinearGradient colors={gradients.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.inner}>
        {title ? (
          <View style={styles.titleRow}>
            <LinearGradient colors={accent ? [accent, `${accent}55`] : gradients.gold} style={styles.titleBar} />
            <Text style={[styles.title, accent ? { color: accent } : null]} accessibilityRole="header">
              {title}
            </Text>
          </View>
        ) : null}
        {children}
      </LinearGradient>
    </View>
  );
}

export const cardStyles = StyleSheet.create({
  body: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18, textAlign: 'left' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  inner: { borderRadius: radius.lg - 1, padding: spacing.lg, gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titleBar: { width: 4, height: 16, borderRadius: 2 },
  title: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
});
