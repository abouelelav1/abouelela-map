import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Polyline, Stop } from 'react-native-svg';

import { gradients, tactical } from '@/theme';

import { chamferPoints } from './TacticalFrame';

let seq = 0;

interface ChamferBoxProps {
  children?: ReactNode;
  cut?: number;
  /** Top-to-bottom fill. */
  fill?: readonly string[];
  stroke?: string;
  /** Gold (or other) brackets on the four corners. */
  corners?: string;
  style?: StyleProp<ViewStyle>;
}

/** Light cut-corner box: one shape and at most four brackets, cheap enough for long lists. */
export function ChamferBox({ children, cut = 12, fill = gradients.gunmetal, stroke = tactical.steel, corners, style }: ChamferBoxProps) {
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  const [id] = useState(() => `chb${++seq}`);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - w) > 0.5 || Math.abs(height - h) > 0.5) setSize({ w: width, h: height });
  };
  const c = Math.min(cut, w / 4, h / 3);
  const a = c + 12;
  return (
    <View onLayout={onLayout} style={style}>
      {w > 0 && h > 0 ? (
        <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              {fill.map((s, i) => (
                <Stop key={i} offset={fill.length > 1 ? i / (fill.length - 1) : 0} stopColor={s} />
              ))}
            </LinearGradient>
          </Defs>
          <Polygon points={chamferPoints(w, h, c, 0.75)} fill={`url(#${id})`} stroke={stroke} strokeWidth={1.5} />
          {corners
            ? [
                `${a},1.5 ${c},1.5 1.5,${c} 1.5,${a}`,
                `${w - a},1.5 ${w - c},1.5 ${w - 1.5},${c} ${w - 1.5},${a}`,
                `${a},${h - 1.5} ${c},${h - 1.5} 1.5,${h - c} 1.5,${h - a}`,
                `${w - a},${h - 1.5} ${w - c},${h - 1.5} ${w - 1.5},${h - c} ${w - 1.5},${h - a}`,
              ].map((p) => <Polyline key={p} points={p} fill="none" stroke={corners} strokeWidth={2} />)
            : null}
        </Svg>
      ) : null}
      {children}
    </View>
  );
}
