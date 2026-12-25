import type { ComponentRef, Ref } from 'react';
import { Platform, StyleSheet, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { keepLtr, keepNumbers } from '@/lib/bidi';
import { isRTL } from '@/lib/rtl';

import { fontFamilyFor, hasArabic, lineHeightFor } from '@/theme/typography';

export interface AppTextProps extends RNTextProps {
  ref?: Ref<ComponentRef<typeof RNText>>;
  /** Rajdhani for numbers, tiers, prices and English game terms. Defaults to Cairo. */
  numeric?: boolean;
}

/**
 * Drop-in replacement for React Native's `Text` that applies the brand fonts.
 * Maps `fontWeight` to the matching font family (Android ignores weight for custom fonts)
 * and never lets a line be shorter than Cairo needs, or Android cuts the dots under a final "ي".
 * Rajdhani has no Arabic letters: a `numeric` line that holds some is set in Cairo, not in the phone's own font.
 */
export function Text({ numeric = false, style, ref, children, ...rest }: AppTextProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  const face = numeric && !hasArabic(children) ? 'rajdhani' : 'cairo';
  // A style may name a Rajdhani family itself; its weight is in the name.
  const named = flat.fontFamily?.startsWith('Rajdhani') && hasArabic(children) ? fontFamilyFor('cairo', flat.fontFamily.slice(9, 12)) : flat.fontFamily;
  const fontFamily = named ?? fontFamilyFor(face, flat.fontWeight);
  // Native mirrors textAlign left/right in RTL; the web does not, so swap here.
  const mirrored =
    Platform.OS === 'web' && isRTL() && (flat.textAlign === 'left' || flat.textAlign === 'right')
      ? ({ textAlign: flat.textAlign === 'left' ? 'right' : 'left' } as const)
      : null;
  const lineHeight = lineHeightFor(fontFamily, flat.fontSize, flat.lineHeight);
  // JSX like `{done} / {total}` arrives as several pieces: join them so the whole line is isolated once.
  const pieces = numeric && isRTL() ? (Array.isArray(children) ? children : [children]) : null;
  const content = pieces?.every((c) => typeof c === 'string' || typeof c === 'number') ? keepLtr(pieces.join('')) : typeof children === 'string' && isRTL() ? keepNumbers(children) : children;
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
