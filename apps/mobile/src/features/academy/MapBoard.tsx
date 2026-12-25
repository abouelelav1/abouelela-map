import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { Image } from 'expo-image';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { LOCAL_ASSETS } from '@/assets/localAssets.generated';
import type { RegionId } from '@/domain/academy/map';

import { ac } from './theme';

type Point = [x: number, y: number];
type LaneId = 'top' | 'mid' | 'bottom';

const LANES: Record<LaneId, string> = {
  top: 'M52 338V92Q52 52 92 52H338',
  mid: 'M66 334 334 66',
  bottom: 'M62 348H308Q348 348 348 308V62',
};
const RIVER = 'M66 66C126 108 152 158 200 200S274 292 334 334';

/** Our turrets; the enemy's are the same points mirrored through the centre. */
const TURRETS: Point[] = [[52, 146], [52, 206], [52, 266], [162, 238], [130, 270], [100, 300], [254, 348], [194, 348], [134, 348]];
const CAMPS: Point[] = [[104, 180], [92, 232], [138, 206], [180, 306], [232, 300], [206, 262]];
const TREES: [number, number, number][] = [
  [84, 158, 9], [118, 218, 11], [82, 204, 7], [146, 176, 8], [112, 252, 7], [158, 318, 9],
  [214, 322, 8], [246, 270, 9], [184, 278, 7], [262, 318, 7], [96, 118, 7], [168, 210, 6],
];
export const BUSHES: Point[] = [[84, 100], [136, 152], [174, 158], [226, 242], [264, 248], [316, 300]];
const mirror = ([x, y]: Point): Point => [400 - x, 400 - y];

/** Lane centre lines as points, for the marching minions (corners are the same quadratic curves). */
const corner = (a: Point, c: Point, b: Point): Point[] =>
  [0.2, 0.4, 0.6, 0.8, 1].map((t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1]]);
const LANE_POINTS: Record<LaneId, Point[]> = {
  top: [[52, 338], [52, 92], ...corner([52, 92], [52, 52], [92, 52]), [338, 52]],
  mid: [[66, 334], [334, 66]],
  bottom: [[62, 348], [308, 348], ...corner([308, 348], [348, 348], [348, 308]), [348, 62]],
};

function measure(points: Point[]) {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1] as Point, points[i] as Point];
    at.push((at[i - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { xs: points.map((p) => p[0]), ys: points.map((p) => p[1]), at };
}
const TRACKS = { top: measure(LANE_POINTS.top), mid: measure(LANE_POINTS.mid), bottom: measure(LANE_POINTS.bottom) };

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Minion({ clock, lane, offset, enemy }: { clock: SharedValue<number>; lane: LaneId; offset: number; enemy: boolean }) {
  const { xs, ys, at } = TRACKS[lane];
  const animatedProps = useAnimatedProps(() => {
    const t = (clock.value + 1 - offset) % 1;
    const share = enemy ? 1 - t * 0.48 : t * 0.48;
    const target = share * (at[at.length - 1] ?? 0);
    let i = 1;
    while (i < at.length - 1 && (at[i] ?? 0) < target) i++;
    const from = at[i - 1] ?? 0;
    const part = (target - from) / Math.max(1, (at[i] ?? 0) - from);
    const x0 = xs[i - 1] ?? 0;
    const y0 = ys[i - 1] ?? 0;
    return {
      cx: x0 + ((xs[i] ?? 0) - x0) * part,
      cy: y0 + ((ys[i] ?? 0) - y0) * part,
      opacity: t < 0.05 ? t / 0.05 : t > 0.92 ? (1 - t) / 0.08 : 1,
    };
  });
  return <AnimatedCircle animatedProps={animatedProps} r={4} fill={enemy ? ac.red : ac.blueLight} stroke={ac.bg} strokeWidth={1.5} />;
}

function Marching() {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.linear }), -1);
    return () => cancelAnimation(clock);
  }, [clock]);
  return (
    <G pointerEvents="none">
      {(['top', 'mid', 'bottom'] as const).flatMap((lane, l) =>
        [false, true].flatMap((enemy) => [0, 1, 2].map((i) => <Minion key={`${lane}${enemy}${i}`} clock={clock} lane={lane} enemy={enemy} offset={(l * 1.2 + i * 0.4) / 9} />)),
      )}
    </G>
  );
}

/**
 * Optional picture of the real map: drop a square image at `assets/images/academy/map.webp` (our base
 * bottom left) and it replaces the drawn ground. Lanes, turrets and labels stay tappable on top.
 */
const PHOTO = LOCAL_ASSETS['academy/map'] ?? null;

interface MapBoardProps {
  active?: RegionId | null;
  onPick?: (id: RegionId) => void;
  animate?: boolean;
  label: string;
  children?: ReactNode;
}

/** The MOBA map: interactive on the academy home, and the base of the lesson diagrams. */
export function MapBoard({ active = null, onPick, animate = false, label, children }: MapBoardProps) {
  const still = useReducedMotion();
  const pick = (id: RegionId) => ({ onPress: onPick ? () => onPick(id) : () => undefined });
  const on = (id: RegionId) => active === id;
  return (
    <View accessible={!onPick} accessibilityLabel={label} style={{ width: '100%', aspectRatio: 1 }}>
      {PHOTO ? <Image source={PHOTO} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <Svg width="100%" height="100%" viewBox="0 0 400 400" style={StyleSheet.absoluteFill}>
        {PHOTO ? null : <Rect width={400} height={400} rx={14} fill={ac.bg} />}
        <Rect x={14} y={14} width={372} height={372} rx={8} fill={on('jungle') ? ac.jungleOn : ac.jungle} fillOpacity={PHOTO ? (on('jungle') ? 0.35 : 0) : 1} {...pick('jungle')} />
        {PHOTO ? null : [...TREES, ...TREES.map(([x, y, r]): [number, number, number] => [400 - x, 400 - y, r])].map(([x, y, r]) => (
          <Path key={`${x}-${y}`} d={`M${x} ${y - r * 1.4}L${x + r} ${y + r * 0.7}H${x - r}Z`} fill={ac.tree} pointerEvents="none" />
        ))}
        {[...CAMPS, ...CAMPS.map(mirror)].map(([x, y]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={6} fill={on('jungle') ? ac.gold : ac.purple} stroke={ac.bg} strokeWidth={2} pointerEvents="none" />
        ))}
        <Path d={RIVER} stroke={on('river') ? ac.gold : ac.river} strokeWidth={30} strokeOpacity={PHOTO ? (on('river') ? 0.55 : 0) : 1} fill="none" strokeLinecap="round" {...pick('river')} />
        {PHOTO || on('river') ? null : <Path d={RIVER} stroke={ac.blueLight} strokeOpacity={0.5} strokeWidth={2.5} strokeDasharray="22 26" fill="none" strokeLinecap="round" pointerEvents="none" />}
        {BUSHES.map(([x, y]) => (
          <Ellipse key={x} cx={x} cy={y} rx={10} ry={6} fill={ac.bush} stroke={ac.bg} strokeWidth={1.5} pointerEvents="none" />
        ))}
        {(['top', 'mid', 'bottom'] as const).map((id) => (
          <G key={id} {...pick(id)}>
            {PHOTO ? null : <Path d={LANES[id]} stroke={ac.bg} strokeWidth={25} fill="none" />}
            <Path d={LANES[id]} stroke={on(id) ? ac.gold : ac.lane} strokeWidth={19} strokeOpacity={PHOTO ? (on(id) ? 0.55 : 0) : 1} fill="none" />
            {PHOTO || on(id) ? null : <Path d={LANES[id]} stroke={ac.purpleLight} strokeOpacity={0.35} strokeWidth={3} fill="none" pointerEvents="none" />}
          </G>
        ))}
        {([[128, 118], [272, 282]] as Point[]).map(([x, y]) => (
          <G key={x} {...pick('monsters')}>
            <Circle cx={x} cy={y} r={19} fill={ac.bg} />
            <Circle cx={x} cy={y} r={14} fill={on('monsters') ? ac.gold : ac.monster} />
            <Path d={`M${x - 7} ${y - 4}L${x - 2} ${y}M${x + 7} ${y - 4}L${x + 2} ${y}M${x - 6} ${y + 7}L${x - 2} ${y + 4}L${x + 2} ${y + 7}L${x + 6} ${y + 4}`} stroke={ac.bg} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          </G>
        ))}
        {[{ x: 52, y: 348, c: ac.blueLight }, { x: 348, y: 52, c: ac.red }].map(({ x, y, c }) => (
          <G key={x} {...pick('base')}>
            <Circle cx={x} cy={y} r={31} fill={ac.bg} />
            <Circle cx={x} cy={y} r={27} fill={on('base') ? ac.gold : ac.panel2} />
            <Path d={`M${x} ${y - 17}L${x + 13} ${y}L${x} ${y + 17}L${x - 13} ${y}Z`} fill={c} stroke={ac.bg} strokeWidth={2.5} strokeLinejoin="round" />
          </G>
        ))}
        {animate && !still ? <Marching /> : null}
        {[...TURRETS.map((p) => ({ p, c: ac.blueLight as string })), ...TURRETS.map((p) => ({ p: mirror(p), c: ac.red as string }))].map(({ p: [x, y], c }) => (
          <G key={`${x}-${y}`} {...pick('turrets')}>
            <Path d={`M${x - 7} ${y + 8}V${y - 4}L${x} ${y - 11}L${x + 7} ${y - 4}V${y + 8}Z`} fill={c} stroke={ac.bg} strokeWidth={2.5} strokeLinejoin="round" />
            {on('turrets') ? <Circle cx={x} cy={y} r={17} fill="none" stroke={ac.gold} strokeWidth={4} /> : null}
          </G>
        ))}
        {children}
      </Svg>
    </View>
  );
}
