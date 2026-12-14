import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Surface card used by the hero detail sections. */
export function Card({ title, children, style, accent }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle>; accent?: string }) {
  return (
    <View style={[styles.card, style]}>
      {title ? <Text style={[styles.title, accent ? { color: accent } : null]}>{title}</Text> : null}
      {children}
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
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
});
