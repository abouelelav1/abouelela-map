import { useId, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, Polyline, Stop } from 'react-native-svg';

import { chamferPoints } from '@/components/ui/TacticalFrame';
import { colors, lobby, tactical } from '@/theme';

type Tone = 'violet' | 'gold';
const TONES = {
  violet: { edge: lobby.edge, bright: lobby.neon, glow: lobby.glow },
  gold: { edge: tactical.goldEdge, bright: tactical.goldBright, glow: lobby.goldGlow },
} as const;

/** Measures itself, so the drawn shape always fits the box. */
function useSize() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setSize((s) => (Math.abs(s.w - w) > 0.5 || Math.abs(s.h - h) > 0.5 ? { w, h } : s));
  };
  return { ...size, onLayout };
}

/** Bright strokes on two opposite cut corners. */
function Accents({ w, h, c, color, width }: { w: number; h: number; c: number; color: string; width: number }) {
  const a = c + Math.min(26, w * 0.16);
  return [`1.5,${a} 1.5,${c} ${c},1.5 ${a},1.5`, `${w - a},${h - 1.5} ${w - c},${h - 1.5} ${w - 1.5},${h - c} ${w - 1.5},${h - a}`].map((p) => (
    <Polyline key={p} points={p} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />
  ));
}

/** Dark glass with a glowing violet or gold edge, for buttons and pills. */
export function GlassBox({ children, tone = 'violet', cut = 9, style }: { children?: ReactNode; tone?: Tone; cut?: number; style?: StyleProp<ViewStyle> }) {
  const { w, h, onLayout } = useSize();
  const id = `gl${useId().replace(/:/g, '')}`;
  const { edge, bright, glow } = TONES[tone];
  const c = Math.min(cut, h / 3);
  const mid = w * 0.2;
  return (
    <View onLayout={onLayout} style={style}>
      {w > 0 ? (
        <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lobby.glassTop} />
              <Stop offset="1" stopColor={lobby.glassBottom} />
            </LinearGradient>
          </Defs>
          <Polygon points={chamferPoints(w, h, c, 2)} fill={`url(#${id})`} stroke={glow} strokeWidth={4} />
          <Polygon points={chamferPoints(w, h, c, 1.5)} fill="none" stroke={edge} strokeWidth={1.2} />
          <Accents w={w} h={h} c={c} color={bright} width={2} />
          <Path d={`M${w / 2 - mid} 1.5 H${w / 2 + mid} M${w / 2 - mid} ${h - 1.5} H${w / 2 + mid}`} stroke={bright} strokeOpacity={0.75} strokeWidth={2} />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

/**
 * A picture box with cut corners. The corners are painted over in the page's colour, because React
 * Native cannot clip a view to a polygon without a native mask module.
 */
export function PosterFrame({ children, tone = 'violet', cut = 16, style }: { children?: ReactNode; tone?: Tone; cut?: number; style?: StyleProp<ViewStyle> }) {
  const { w, h, onLayout } = useSize();
  const { edge, bright, glow } = TONES[tone];
  const c = cut;
  const gold = tone === 'gold';
  return (
    <View onLayout={onLayout} style={[styles.poster, style]}>
      {children}
      {w > 0 ? (
        <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={`M0 0 H${c} L0 ${c} Z M${w} 0 V${c} L${w - c} 0 Z M${w} ${h} H${w - c} L${w} ${h - c} Z M0 ${h} V${h - c} L${c} ${h} Z`} fill={colors.background} />
          <Polygon points={chamferPoints(w, h, c, 3)} fill="none" stroke={glow} strokeWidth={6} />
          <Polygon points={chamferPoints(w, h, c, 1)} fill="none" stroke={gold ? bright : edge} strokeWidth={gold ? 2 : 1.5} />
          {gold ? <Polygon points={chamferPoints(w, h, c - 2, 6)} fill="none" stroke={edge} strokeOpacity={0.55} strokeWidth={1} /> : null}
          <Accents w={w} h={h} c={c} color={bright} width={gold ? 4 : 2.5} />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ poster: { overflow: 'hidden', backgroundColor: tactical.gunmetalDeep } });
