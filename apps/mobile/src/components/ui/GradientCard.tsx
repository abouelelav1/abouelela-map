import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { spacing, tactical } from '@/theme';

import { ChamferBox } from './ChamferBox';

interface GradientCardProps {
  children: ReactNode;
  /** `surface` = plain steel card; `highlight` = the same card with gold corners. */
  variant?: 'surface' | 'highlight';
  /** Gold corners too (kept for callers that ask for emphasis). */
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Splits border styling out of a caller's style: the frame draws the border, in the caller's colour. */
function withoutBorder(style: StyleProp<ViewStyle>): { rest: ViewStyle; color: string | undefined } {
  const { borderColor, borderWidth: _w, borderRadius: _r, ...rest } = StyleSheet.flatten(style) ?? {};
  return { rest, color: typeof borderColor === 'string' ? borderColor : undefined };
}

/** The app's standard card: cut corners on brushed steel. */
export function GradientCard({ children, variant = 'surface', glow = false, style, contentStyle }: GradientCardProps) {
  const outer = withoutBorder(style);
  const inner = withoutBorder(contentStyle);
  return (
    <ChamferBox stroke={inner.color ?? outer.color ?? tactical.steel} corners={glow || variant === 'highlight' ? tactical.goldEdge : undefined} style={outer.rest}>
      <View style={[styles.inner, inner.rest]}>{children}</View>
    </ChamferBox>
  );
}

const styles = StyleSheet.create({ inner: { padding: spacing.lg, gap: spacing.md } });
