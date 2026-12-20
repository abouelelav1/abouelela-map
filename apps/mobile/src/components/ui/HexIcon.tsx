import type { LucideIcon } from 'lucide-react-native';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';

import { colors, tactical } from '@/theme';

function hex(size: number, inset: number): string {
  const c = size / 2;
  const r = c - inset;
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${c + r * Math.cos(a)},${c + r * Math.sin(a)}`;
  }).join(' ');
}

/** Hexagonal forged badge holding a line icon (section headers, settings rows). */
export function HexIcon({ icon: Icon, size = 36, accent = colors.goldHighlight }: { icon: LucideIcon; size?: number; accent?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`e${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={accent} />
            <Stop offset="1" stopColor={tactical.steel} />
          </LinearGradient>
          <LinearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#221C3A" />
            <Stop offset="1" stopColor="#0C0A16" />
          </LinearGradient>
        </Defs>
        <Polygon points={hex(size, 0.5)} fill={`url(#e${id})`} />
        <Polygon points={hex(size, 2.5)} fill={`url(#f${id})`} />
      </Svg>
      <Icon size={size * 0.46} color={accent} strokeWidth={2.2} />
    </View>
  );
}
