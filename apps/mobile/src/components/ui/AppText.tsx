import type { ComponentRef, Ref } from 'react';
import { Platform, StyleSheet, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { keepLtr } from '@/lib/bidi';
import { isRTL } from '@/lib/rtl';

import { fontFamilyFor } from '@/theme/typography';

export interface AppTextProps extends RNTextProps {
  ref?: Ref<ComponentRef<typeof RNText>>;
  /** Rajdhani for numbers, tiers, prices and English game terms. Defaults to Cairo. */
  numeric?: boolean;
}

/**
 * Drop-in replacement for React Native's `Text` that applies the brand fonts.
 * Maps `fontWeight` to the matching font family (Android ignores weight for custom fonts)
 * and gives Cairo a little extra line height so Arabic dots and marks are never clipped.
 */
export function Text({ numeric = false, style, ref, children, ...rest }: AppTextProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  const face = numeric ? 'rajdhani' : 'cairo';
  const fontFamily = flat.fontFamily ?? fontFamilyFor(face, flat.fontWeight);
  // Native mirrors textAlign left/right in RTL; the web does not, so swap here.
  const mirrored =
    Platform.OS === 'web' && isRTL() && (flat.textAlign === 'left' || flat.textAlign === 'right')
      ? ({ textAlign: flat.textAlign === 'left' ? 'right' : 'left' } as const)
      : null;
  const lineHeight =
    flat.lineHeight ?? (!numeric && typeof flat.fontSize === 'number' ? Math.round(flat.fontSize * 1.45) : undefined);
  // JSX like `{done} / {total}` arrives as several pieces: join them so the whole line is isolated once.
  const pieces = numeric && isRTL() ? (Array.isArray(children) ? children : [children]) : null;
  const content = pieces?.every((c) => typeof c === 'string' || typeof c === 'number') ? keepLtr(pieces.join('')) : children;
  return (
    <RNText
      ref={ref}
      {...rest}
      style={[style, { fontFamily, fontWeight: 'normal' }, lineHeight !== undefined ? { lineHeight } : null, mirrored]}
    >
      {content}
    </RNText>
  );
}
