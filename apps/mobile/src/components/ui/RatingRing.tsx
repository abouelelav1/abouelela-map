import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { colors, fontWeight, glow } from '@/theme';
import { Text } from './AppText';

interface RatingRingProps {
  /** 0–10 score shown in the centre. */
  score: number;
  label: string;
  size?: number;
  /** Optional inner arcs (0–100), drawn as thinner concentric rings like the reference design. */
  innerValues?: { value: number; color: string }[];
}

/** SVG circular rating gauge (270° arc, gold → purple gradient) with concentric stat arcs. */
export function RatingRing({ score, label, size = 168, innerValues = [] }: RatingRingProps) {
  const id = useId().replace(/:/g, '');
  const stroke = Math.round(size * 0.065);
  const c = size / 2;
  const sweep = 0.75; // 270°
  const clamped = Math.max(0, Math.min(10, score));

  const arc = (radius: number, fraction: number) => {
    const circumference = 2 * Math.PI * radius;
    return {
      track: `${circumference * sweep} ${circumference}`,
      value: `${circumference * sweep * fraction} ${circumference}`,
    };
  };

  const main = arc(c - stroke, clamped / 10);

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 10, now: clamped, text: `${clamped.toFixed(1)} / 10` }}
    >
      <Svg width={size} height={size} style={{ transform: [{ rotate: '135deg' }] }}>
        <Defs>
          <LinearGradient id={`ring${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={glow.gold} />
            <Stop offset="1" stopColor={glow.purple} />
          </LinearGradient>
        </Defs>
        <Circle cx={c} cy={c} r={c - stroke} stroke={colors.border} strokeWidth={stroke} strokeDasharray={main.track} strokeLinecap="round" fill="none" />
        <Circle cx={c} cy={c} r={c - stroke} stroke={glow.purple} strokeOpacity={0.18} strokeWidth={stroke * 2.2} strokeDasharray={main.value} strokeLinecap="round" fill="none" />
        <Circle cx={c} cy={c} r={c - stroke} stroke={`url(#ring${id})`} strokeWidth={stroke} strokeDasharray={main.value} strokeLinecap="round" fill="none" />
        {innerValues.map((inner, i) => {
          const radius = c - stroke * (2.6 + i * 1.5);
          const a = arc(radius, Math.max(0, Math.min(100, inner.value)) / 100);
          const w = Math.max(3, stroke * 0.55);
          return (
            <Circle key={i} cx={c} cy={c} r={radius} stroke={inner.color} strokeWidth={w} strokeDasharray={a.value} strokeLinecap="round" fill="none" strokeOpacity={0.85} />
          );
        })}
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text numeric style={[styles.score, { fontSize: size * 0.24 }]}>{clamped.toFixed(1)}</Text>
        <Text style={[styles.label, { fontSize: Math.max(10, size * 0.075) }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  score: { color: colors.text, fontWeight: fontWeight.black, letterSpacing: -0.5 },
  label: { color: colors.textSecondary, fontWeight: fontWeight.semibold, marginTop: -2 },
});
