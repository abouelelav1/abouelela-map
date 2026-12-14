import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';

import { glow as glowColors } from '@/theme';

interface GlowRingProps {
  size: number;
  /** Ring colour; a lighter tint is derived for the gradient stroke. */
  color?: string;
  /** Second gradient stop (defaults to a darker version of the same hue via opacity). */
  colorEnd?: string;
  strokeWidth?: number;
  /** Draws a soft halo outside the ring. */
  glow?: boolean;
  /** Fill behind the content. */
  fill?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Circular frame with a gradient stroke and an optional soft outer glow (stacked translucent
 * strokes — SVG blur filters are not reliable on Android). Content is clipped to the circle.
 */
export function GlowRing({
  size,
  color = glowColors.purple,
  colorEnd,
  strokeWidth = 2.5,
  glow = true,
  fill = '#141222',
  children,
  style,
}: GlowRingProps) {
  const id = useId().replace(/:/g, '');
  const halo = glow ? Math.max(4, Math.round(size * 0.09)) : 0;
  const outer = size + halo * 2;
  const c = outer / 2;
  const r = size / 2 - strokeWidth / 2;
  const inner = size - strokeWidth * 2;

  return (
    <View style={[{ width: outer, height: outer }, style]}>
      <Svg width={outer} height={outer} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`stroke${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={colorEnd ?? color} stopOpacity={colorEnd ? 1 : 0.45} />
          </LinearGradient>
          <RadialGradient id={`fill${id}`} cx="50%" cy="35%" r="65%">
            <Stop offset="0" stopColor={color} stopOpacity={0.28} />
            <Stop offset="1" stopColor={fill} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        {glow
          ? [0.06, 0.1, 0.16].map((opacity, i) => (
              <Circle
                key={opacity}
                cx={c}
                cy={c}
                r={r + halo * (1 - i * 0.3)}
                stroke={color}
                strokeOpacity={opacity}
                strokeWidth={halo * (0.9 - i * 0.25)}
                fill="none"
              />
            ))
          : null}
        <Circle cx={c} cy={c} r={r} fill={`url(#fill${id})`} stroke={`url(#stroke${id})`} strokeWidth={strokeWidth} />
      </Svg>
      <View
        style={[
          styles.content,
          { top: halo + strokeWidth, start: halo + strokeWidth, width: inner, height: inner, borderRadius: inner / 2 },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { position: 'absolute', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
