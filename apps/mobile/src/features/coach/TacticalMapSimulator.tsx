import { boardAfter, pointOf, type Hero, type MapPoint, type OptionKey, type Scenario, type ScenarioOption } from '@abouelela/shared';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, FadeIn, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { gameAsset } from '@/assets';
import { Text } from '@/components/ui/AppText';
import { layoutLabels, type Plate } from '@/domain/coach/labels';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { absoluteFillObject, colors, fontWeight, tactical } from '@/theme';

import { BattleMap, MAP_H, MAP_W, toMap } from './BattleMap';

export const OPTION_COLORS: Record<OptionKey, string> = { a: colors.goldHighlight, b: '#A78BFA', c: '#22D3EE' };
const MOVE_MS = 1700;
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** 0 → 1 again and again; stands still with Reduce Motion. */
function useClock(duration: number): SharedValue<number> {
  const still = useReducedMotion();
  const clock = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    clock.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1);
    return () => cancelAnimation(clock);
  }, [clock, duration, still]);
  return clock;
}

// ---- minions ----
const LANE_TRACKS: MapPoint[][] = [
  [[54, 300], [54, 74], [65, 47], [92, 36], [500, 36]],
  [[110, 314], [490, 86]],
  [[110, 364], [508, 364], [535, 353], [546, 326], [546, 100]],
];
function Minion({ clock, track, offset, enemy }: { clock: SharedValue<number>; track: MapPoint[]; offset: number; enemy: boolean }) {
  const { xs, ys, at } = useMemo(() => {
    const lengths = [0];
    for (let i = 1; i < track.length; i++) lengths.push(lengths[i - 1]! + Math.hypot(track[i]![0] - track[i - 1]![0], track[i]![1] - track[i - 1]![1]));
    return { xs: track.map((p) => p[0]), ys: track.map((p) => p[1]), at: lengths };
  }, [track]);
  const animatedProps = useAnimatedProps(() => {
    const t = (clock.value + offset) % 1;
    const target = (enemy ? 1 - t * 0.47 : t * 0.47) * (at[at.length - 1] ?? 0);
    let i = 1;
    while (i < at.length - 1 && (at[i] ?? 0) < target) i++;
    const from = at[i - 1] ?? 0;
    const part = (target - from) / Math.max(1, (at[i] ?? 0) - from);
    const x = xs[i - 1] ?? 0;
    const y = ys[i - 1] ?? 0;
    return { cx: x + ((xs[i] ?? 0) - x) * part, cy: y + ((ys[i] ?? 0) - y) * part, opacity: t < 0.08 ? t / 0.08 : t > 0.9 ? (1 - t) / 0.1 : 1 };
  });
  return <AnimatedCircle animatedProps={animatedProps} r={3.4} fill={enemy ? '#FF7A7A' : '#7FD8FF'} stroke="#05060A" strokeWidth={1} />;
}

// ---- arrows ----
/** A curved arrow between two places, shortened so it does not run under the portraits. */
function arrowPath(from: MapPoint, to: MapPoint): { line: string; head: string } | null {
  const [x1, y1] = toMap(from);
  const [x2, y2] = toMap(to);
  const d = Math.hypot(x2 - x1, y2 - y1);
  if (d < 46) return null;
  const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d];
  const bend = Math.min(26, d * 0.14);
  const [cx, cy] = [(x1 + x2) / 2 - uy * bend, (y1 + y2) / 2 + ux * bend];
  const [sx, sy] = [x1 + ux * 22, y1 + uy * 22];
  const back = Math.hypot(x2 - cx, y2 - cy);
  const [ex, ey] = [(x2 - cx) / back, (y2 - cy) / back];
  const [tx, ty] = [x2 - ex * 20, y2 - ey * 20];
  return {
    line: `M${sx} ${sy}Q${cx} ${cy} ${tx - ex * 6} ${ty - ey * 6}`,
    head: `M${tx} ${ty}L${tx - ex * 11 - ey * 6} ${ty - ey * 11 + ex * 6}L${tx - ex * 11 + ey * 6} ${ty - ey * 11 - ex * 6}Z`,
  };
}
function Arrow({ from, to, enemy, clock }: { from: MapPoint; to: MapPoint; enemy: boolean; clock: SharedValue<number> }) {
  const path = arrowPath(from, to);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: -clock.value * 60 }));
  if (!path) return null;
  const color = enemy ? '#FF7A7A' : '#7FD8FF';
  return (
    <G>
      <Path d={path.line} stroke={color} strokeOpacity={0.22} strokeWidth={9} fill="none" strokeLinecap="round" />
      <AnimatedPath animatedProps={animatedProps} d={path.line} stroke={color} strokeWidth={3} strokeDasharray="7 8" fill="none" strokeLinecap="round" />
      <Path d={path.head} fill={color} />
    </G>
  );
}

// ---- units ----
function Token({ heroId, name, at, down, enemy, me, width, size, order }: { heroId: string; name: string; at: MapPoint; down: boolean; enemy: boolean; me: boolean; width: number; size: number; order: number }) {
  const still = useReducedMotion();
  const k = width / MAP_W;
  const [mx, my] = toMap(at);
  const [tx, ty] = [mx * k - size / 2, my * k - size / 2];
  const x = useSharedValue(tx);
  const y = useSharedValue(ty);
  const shown = useSharedValue(1);
  const breath = useSharedValue(0);
  useEffect(() => {
    const to = { duration: still ? 0 : MOVE_MS, easing: Easing.inOut(Easing.cubic) };
    x.value = withTiming(tx, to);
    y.value = withTiming(ty, to);
    // A fallen hero fades once the others have reached him.
    shown.value = withDelay(down && !still ? MOVE_MS * 0.8 : 0, withTiming(down ? 0.32 : 1, { duration: 350 }));
  }, [tx, ty, down, still, x, y, shown]);
  useEffect(() => {
    if (still || down) return;
    breath.value = withDelay(order * 130, withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(breath);
  }, [still, down, order, breath]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value }, { translateY: y.value - breath.value * 1.6 }] }));
  const color = me ? tactical.goldBright : enemy ? tactical.redTeam : tactical.blueTeam;
  const source = gameAsset('heroes', heroId);
  return (
    <Animated.View style={[styles.token, { width: size, height: size, borderRadius: size / 2, borderColor: color, boxShadow: `0 0 ${me ? 12 : 8}px ${color}` }, me && styles.meToken, style]}>
      {source ? <Image source={source} style={styles.portrait} contentFit="cover" accessible={false} /> : <Text style={styles.initial}>{name.slice(0, 1)}</Text>}
      {down ? (
        <Animated.View entering={FadeIn.delay(still ? 0 : MOVE_MS * 0.8)} style={styles.fallen}>
          <Svg width="70%" height="70%" viewBox="0 0 20 20"><Path d="M4 4 16 16M16 4 4 16" stroke="#FF5A5A" strokeWidth={3} strokeLinecap="round" /></Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function Pulse({ at, color, width, radius }: { at: MapPoint; color: string; width: number; radius: number }) {
  const clock = useClock(1700);
  const [mx, my] = toMap(at);
  const k = width / MAP_W;
  const r = radius * k;
  const style = useAnimatedStyle(() => ({ opacity: 0.85 * (1 - clock.value), transform: [{ scale: 0.55 + clock.value * 0.75 }] }));
  return <Animated.View pointerEvents="none" style={[styles.pulse, { width: r * 2, height: r * 2, borderRadius: r, borderColor: color, left: mx * k - r, top: my * k - r }, style]} />;
}

function Objective({ kind, at, label }: { kind: 'lord' | 'turtle'; at: Plate; label: string }) {
  const clock = useClock(2200);
  const glow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + Math.sin(clock.value * Math.PI * 2) * 0.05 }] }));
  const color = kind === 'lord' ? colors.goldHighlight : '#22D3EE';
  return (
    <Animated.View pointerEvents="none" style={[styles.objective, { left: at.x - at.w / 2, top: at.y - at.h / 2, width: at.w, height: at.h }, glow]}>
      <Svg width={34} height={34} viewBox="0 0 40 40">
        <Circle cx={20} cy={20} r={18} fill="#17130A" stroke={color} strokeWidth={2.4} />
        {kind === 'lord' ? (
          <Path d="M8 10c1 6 4 8 7 9l-1 6 4 6h4l4-6-1-6c3-1 6-3 7-9-3 3-6 4-9 4h-6c-3 0-6-1-9-4zM16 21l3 2-3 1zM24 21l-3 2 3 1z" fill={color} fillRule="evenodd" />
        ) : (
          <Path d="M20 8 29 13v12l-9 7-9-7V13zM20 13l-5 3v6l5 4 5-4v-6z" fill={color} fillRule="evenodd" />
        )}
      </Svg>
      <View style={[styles.objectiveTag, { borderColor: color }]}><Text style={[styles.objectiveText, { color }]} numberOfLines={1}>{label}</Text></View>
    </Animated.View>
  );
}

export interface TacticalMapProps {
  scenario: Scenario;
  heroById: ReadonlyMap<string, Pick<Hero, 'id' | 'name'>>;
  /** The decision being played; null while the player is choosing. */
  playing: ScenarioOption | null;
  /** Moves already made of `playing` (0 = the start). */
  step: number;
  selected: OptionKey | null;
  onSelect?: (key: OptionKey) => void;
}

/** A 5v5 board that plays a situation: portraits walk, dotted arrows show where, and A / B / C are tappable. */
export function TacticalMapSimulator({ scenario, heroById, playing, step, selected, onSelect }: TacticalMapProps) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const [width, setWidth] = useState(0);
  const flow = useClock(2000);
  const march = useClock(14000);
  const board = useMemo(() => boardAfter(scenario, playing, step), [scenario, playing, step]);
  const before = useMemo(() => (playing && step > 0 ? boardAfter(scenario, playing, step - 1) : null), [scenario, playing, step]);

  const arrows = before
    ? Object.keys(playing?.steps[step - 1]?.move ?? {}).map((id) => ({ id, from: before[id]!.at, to: board[id]!.at }))
    : playing ? [] : Object.entries(scenario.heading).map(([id, to]) => ({ id, from: board[id]!.at, to: pointOf(to) }));
  const look = playing && step > 0 ? playing.steps[step - 1]?.look : undefined;
  const size = Math.max(26, Math.round(width * 0.074));
  const nameOf = (id: string) => { const h = heroById.get(id); return h ? l(h.name) : id; };
  const mine = nameOf(scenario.units[scenario.me]!.heroId);
  const description = isAr ? `خريطة الموقف. ${l(scenario.status)}. إنت ${mine}، بالإطار الدهبي.` : `Map of the situation. ${l(scenario.status)}. You are ${mine}, with the gold ring.`;
  const objectiveLabel = scenario.objective === 'lord' ? (isAr ? 'LORD • اللورد' : 'LORD') : isAr ? 'TURTLE • التيرتل' : 'TURTLE';

  const k = width / MAP_W;
  const px = (p: MapPoint) => { const [x, y] = toMap(p); return { x: x * k, y: y * k }; };
  const plates = useMemo(() => {
    const at = (p: MapPoint) => { const [x, y] = toMap(p); return { x: (x * width) / MAP_W, y: (y * width) / MAP_W }; };
    return layoutLabels({
      board: { w: width, h: (width * MAP_H) / MAP_W },
      heroes: Object.values(board).map((u) => at(u.at)),
      heroSize: size,
      spots: playing ? [] : scenario.options.map((o) => at(pointOf(o.at))),
      sign: scenario.objective && scenario.hotspot ? at(pointOf(scenario.hotspot)) : null,
    });
  }, [board, playing, scenario, size, width]);

  /** The exact places: a dot each, under the heroes. */
  const dots = scenario.options.map((o) => {
    const p = px(pointOf(o.at));
    const color = OPTION_COLORS[o.key];
    const on = selected === o.key;
    return <View key={o.key} pointerEvents="none" style={[styles.spot, { left: p.x - 6, top: p.y - 6, borderColor: color, boxShadow: `0 0 ${on ? 14 : 6}px ${color}`, opacity: playing && !on ? 0.3 : 1 }, on && { backgroundColor: color }]} />;
  });
  const labels = playing ? null : scenario.options.map((o, i) => {
    const plate = plates.spots[i];
    if (!plate) return null;
    const on = selected === o.key;
    const color = OPTION_COLORS[o.key];
    const letter = o.key.toUpperCase();
    return (
      <Pressable
        key={o.key}
        onPress={onSelect ? () => onSelect(o.key) : undefined}
        disabled={!onSelect}
        hitSlop={10}
        accessibilityRole="radio"
        accessibilityState={{ checked: on, disabled: !onSelect }}
        accessibilityLabel={`${isAr ? 'موقع' : 'Spot'} ${letter}: ${l(o.label)}`}
        style={[styles.plate, { left: plate.x - plate.w / 2, top: plate.y - plate.h / 2, width: plate.w, height: plate.h, borderColor: color, boxShadow: `0 0 ${on ? 12 : 4}px ${color}` }, on && { backgroundColor: color }]}
      >
        <Text style={[styles.plateText, { color: on ? tactical.gunmetalDeep : color }]} numberOfLines={1}>{isAr ? `موقع ${letter}` : `Spot ${letter}`}</Text>
      </Pressable>
    );
  });

  return (
    <View style={styles.map} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={description}>
        <BattleMap />
        <Svg width="100%" height="100%" viewBox={`0 0 ${MAP_W} ${MAP_H}`} style={StyleSheet.absoluteFill} pointerEvents="none">
          {LANE_TRACKS.flatMap((track, i) => [false, true].flatMap((enemy) => [0, 0.5].map((o) => <Minion key={`${i}${enemy}${o}`} clock={march} track={track} offset={o + i * 0.17} enemy={enemy} />)))}
          {arrows.map((a) => <Arrow key={`${a.id}-${step}`} from={a.from} to={a.to} enemy={a.id.startsWith('e')} clock={flow} />)}
        </Svg>
      </View>
      {width > 0 ? (
        <>
          {scenario.hotspot ? <Pulse at={pointOf(scenario.hotspot)} color={colors.goldHighlight} width={width} radius={44} /> : null}
          {look ? <Pulse key={`look${step}`} at={pointOf(look)} color="#FFFFFF" width={width} radius={36} /> : null}
          {playing ? null : (
            <Svg width={width} height={(width * MAP_H) / MAP_W} style={StyleSheet.absoluteFill} pointerEvents="none">
              {scenario.options.map((o, i) => {
                const from = px(pointOf(o.at));
                const to = plates.spots[i];
                return to ? <Path key={o.key} d={`M${from.x} ${from.y}L${to.x} ${to.y}`} stroke={OPTION_COLORS[o.key]} strokeOpacity={0.8} strokeWidth={1.5} strokeDasharray="3 3" /> : null;
              })}
            </Svg>
          )}
          {dots}
          <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {Object.entries(board).map(([id, u], i) => (
              <Token key={id} heroId={u.heroId} name={nameOf(u.heroId)} at={u.at} down={u.down} enemy={id.startsWith('e')} me={id === scenario.me} width={width} size={size} order={i} />
            ))}
          </View>
          {scenario.objective && plates.sign ? <Objective kind={scenario.objective} at={plates.sign} label={objectiveLabel} /> : null}
          {labels}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Map coordinates start at the left in both languages.
  map: { direction: 'ltr', width: '100%', aspectRatio: MAP_W / MAP_H, overflow: 'hidden', backgroundColor: '#090B12' },
  token: { position: 'absolute', left: 0, top: 0, borderWidth: 2, backgroundColor: tactical.gunmetalDeep, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  meToken: { borderWidth: 3, zIndex: 3 },
  portrait: { width: '100%', height: '100%' },
  initial: { color: colors.text, fontSize: 14, fontWeight: fontWeight.bold },
  fallen: { ...absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(5,6,10,0.55)' },
  pulse: { position: 'absolute', borderWidth: 2.5 },
  objective: { position: 'absolute', alignItems: 'center' },
  objectiveTag: { marginTop: -6, borderWidth: 1, borderRadius: 6, paddingHorizontal: 5, backgroundColor: 'rgba(12,13,17,0.92)' },
  objectiveText: { fontSize: 9, lineHeight: 14, fontWeight: fontWeight.bold },
  spot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 2, backgroundColor: tactical.gunmetalDeep },
  plate: { position: 'absolute', zIndex: 5, borderWidth: 1.5, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(12,13,17,0.94)' },
  plateText: { fontSize: 12, lineHeight: 20, fontWeight: fontWeight.bold },
});
