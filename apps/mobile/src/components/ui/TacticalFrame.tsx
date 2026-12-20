import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Polygon, Polyline, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/AppText';
import { absoluteFillObject, fontSize, gradients, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

/** Polygon points for a rectangle with 45° cut corners. */
export function chamferPoints(w: number, h: number, c: number, inset = 0): string {
  const i = inset;
  const k = Math.max(0, Math.min(c, w / 2 - i, h / 2 - i));
  return [
    [i + k, i],
    [w - i - k, i],
    [w - i, i + k],
    [w - i, h - i - k],
    [w - i - k, h - i],
    [i + k, h - i],
    [i, h - i - k],
    [i, i + k],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(' ');
}

function HazardBand({ id, x, y, w, h }: { id: string; x: number; y: number; w: number; h: number }) {
  const lines = [];
  for (let i = -h; i < w + h; i += 7) {
    lines.push(<Line key={i} x1={x + i} y1={y + h} x2={x + i + h} y2={y} stroke={tactical.hazard} strokeWidth={2.2} />);
  }
  return (
    <G>
      <Defs>
        <ClipPath id={id}>
          <Rect x={x} y={y} width={w} height={h} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>{lines}</G>
    </G>
  );
}

let frameSeq = 0;

export interface TacticalFrameProps {
  children: ReactNode;
  /** Corner cut size in px. */
  cut?: number;
  /** Diagonal hazard stripes on the top and bottom edges. */
  hazard?: boolean;
  /** Gold corner accents and rivets. */
  ornaments?: boolean;
  /** Accent colour for the corner brackets (defaults to gold). */
  accent?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}

/**
 * Chamfered gunmetal container: brushed steel fill, 1.5px steel border, gold corner brackets,
 * rivets and optional hazard stripes. Sizes itself to its content.
 */
export function TacticalFrame({
  children,
  cut = 16,
  hazard = true,
  ornaments = true,
  accent = tactical.goldEdge,
  style,
  contentStyle,
  onPress,
  accessibilityLabel,
}: TacticalFrameProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [uid] = useState(() => `tf${++frameSeq}`);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - size.w) > 0.5 || Math.abs(height - size.h) > 0.5) setSize({ w: width, h: height });
  };
  const { w, h } = size;
  const c = Math.min(cut, w / 4, h / 4);
  const bandW = Math.min(90, w * 0.28);

  const frame =
    w > 0 && h > 0 ? (
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0.35" y2="1">
            {gradients.gunmetal.map((stop, i) => (
              <Stop key={stop + i} offset={`${(i / (gradients.gunmetal.length - 1)) * 100}%`} stopColor={stop} />
            ))}
          </LinearGradient>
        </Defs>
        <Polygon points={chamferPoints(w, h, c, 0.75)} fill={`url(#${uid}-fill)`} stroke={tactical.steel} strokeWidth={1.5} />
        <Polygon points={chamferPoints(w, h, Math.max(0, c - 2), 4)} fill="none" stroke={tactical.steelLight} strokeOpacity={0.18} strokeWidth={1} />
        {hazard && w > 120 ? (
          <>
            <HazardBand id={`${uid}-hz1`} x={w / 2 - bandW / 2} y={2} w={bandW} h={5} />
            <HazardBand id={`${uid}-hz2`} x={w / 2 - bandW / 2} y={h - 7} w={bandW} h={5} />
          </>
        ) : null}
        {ornaments ? (
          <>
            <Polyline points={`${c + 14},1.5 ${c},1.5 1.5,${c} 1.5,${c + 14}`} fill="none" stroke={accent} strokeWidth={2} />
            <Polyline points={`${w - c - 14},1.5 ${w - c},1.5 ${w - 1.5},${c} ${w - 1.5},${c + 14}`} fill="none" stroke={accent} strokeWidth={2} />
            <Polyline points={`${c + 14},${h - 1.5} ${c},${h - 1.5} 1.5,${h - c} 1.5,${h - c - 14}`} fill="none" stroke={accent} strokeWidth={2} />
            <Polyline
              points={`${w - c - 14},${h - 1.5} ${w - c},${h - 1.5} ${w - 1.5},${h - c} ${w - 1.5},${h - c - 14}`}
              fill="none"
              stroke={accent}
              strokeWidth={2}
            />
            {[
              [c + 6, 7],
              [w - c - 6, 7],
              [c + 6, h - 7],
              [w - c - 6, h - 7],
            ].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.8} fill={tactical.rivet} />
            ))}
          </>
        ) : null}
      </Svg>
    ) : null;

  const content = <View style={[styles.content, contentStyle]}>{children}</View>;

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        onLayout={onLayout}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.root, style, pressed && styles.pressed]}
      >
        {frame}
        {content}
      </Pressable>
    );
  }
  return (
    <View onLayout={onLayout} style={[styles.root, style]}>
      {frame}
      {content}
    </View>
  );
}

/** Chamfered forged-gold call-to-action with « » chevrons. */
export function ChamferButton({
  label,
  onPress,
  accessibilityLabel,
  chevrons = true,
  style,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  chevrons?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [uid] = useState(() => `cb${++frameSeq}`);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (Math.abs(width - size.w) > 0.5 || Math.abs(height - size.h) > 0.5) setSize({ w: width, h: height });
      }}
      style={({ pressed }) => [styles.button, style, pressed && styles.pressed]}
    >
      {size.w > 0 ? (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={`${uid}-g`} x1="0" y1="0" x2="0" y2="1">
              {gradients.forgedGold.map((stop, i) => (
                <Stop key={stop + i} offset={`${(i / (gradients.forgedGold.length - 1)) * 100}%`} stopColor={stop} />
              ))}
            </LinearGradient>
          </Defs>
          <Polygon points={chamferPoints(size.w, size.h, 12, 0.75)} fill={`url(#${uid}-g)`} stroke={tactical.goldBright} strokeWidth={1.5} />
          <Polygon points={chamferPoints(size.w, size.h, 10, 4)} fill="none" stroke={tactical.gunmetalDeep} strokeOpacity={0.35} strokeWidth={1} />
        </Svg>
      ) : null}
      <View style={styles.buttonRow}>
        {chevrons ? <Text style={styles.chevron}>«</Text> : null}
        <Text style={styles.buttonLabel} numberOfLines={1}>
          {label}
        </Text>
        {chevrons ? <Text style={styles.chevron}>»</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { position: 'relative' },
  content: { padding: spacing.lg },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  button: { minHeight: 52, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg },
  buttonRow: { ...absoluteFillObject, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  buttonLabel: {
    color: tactical.gunmetalDeep,
    fontSize: fontSize.md,
    fontFamily: fontFamilyFor('cairo', '800'),
    lineHeight: 24,
  },
  chevron: { color: tactical.gunmetalDeep, fontSize: fontSize.lg, fontFamily: fontFamilyFor('rajdhani', '700'), opacity: 0.75 },
});
