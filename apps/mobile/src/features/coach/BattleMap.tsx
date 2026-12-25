import { MAP_SPOTS, type MapPoint } from '@abouelela/shared';
import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

/** The drawing is 600 × 400; places are percentages (see MAP_SPOTS). Our base is at the bottom left. */
export const MAP_W = 600;
export const MAP_H = 400;
export const toMap = ([x, y]: MapPoint): MapPoint => [(x / 100) * MAP_W, (y / 100) * MAP_H];
const mirror = ([x, y]: MapPoint): MapPoint => [MAP_W - x, MAP_H - y];

const LANES = ['M54 348V74Q54 36 92 36H546', 'M54 348 546 52', 'M54 364H508Q546 364 546 326V52'];
const RIVER = 'M70 62C130 70 178 92 226 132S280 184 300 200 326 228 374 268 470 330 530 338';
const TOWERS: MapPoint[] = (['top_t3', 'top_t2', 'top_t1', 'mid_t3', 'mid_t2', 'mid_t1', 'bottom_t3', 'bottom_t2', 'bottom_t1'] as const).map((s) => toMap(MAP_SPOTS[s]));
const BUSHES: MapPoint[] = (['bush_top', 'bush_pit_top', 'bush_bottom', 'bush_pit_bottom'] as const).map((s) => toMap(MAP_SPOTS[s]));
const CAMPS: MapPoint[] = [[120, 208], [150, 176], [264, 308], [220, 316], [186, 214]];
/** Stone walls of our half; theirs are mirrored. */
const WALLS = [
  'M92 128l34 -10 14 10 -8 14 -36 6z', 'M96 176l16 -8 8 10 -4 30 -16 4z', 'M150 206l22 -14 12 8 -6 16 -24 8z', 'M116 246l30 -10 10 10 -26 18 -14 -4z',
  'M178 268l30 -14 10 8 -10 16 -28 6z', 'M232 278l28 -14 12 8 -8 14 -28 8z', 'M190 328l36 -6 8 10 -10 10 -34 2z', 'M284 324l30 -8 12 8 -8 14 -32 2z', 'M168 118l18 10 -2 14 -16 4 -10 -14z', 'M250 118l22 8 4 14 -14 6 -18 -12z',
];
const TREES: [number, number, number][] = [
  [84, 100, 9], [136, 100, 11], [152, 152, 8], [92, 226, 8], [132, 222, 9], [206, 236, 8], [160, 300, 11], [248, 330, 9], [330, 334, 9], [184, 172, 7], [278, 262, 8], [312, 300, 8], [108, 62, 7], [214, 82, 9], [282, 84, 8],
];

function Tower({ at: [x, y], team }: { at: MapPoint; team: 'blue' | 'red' }) {
  const c = team === 'blue' ? '#4CC9FF' : '#FF5A5A';
  return (
    <G>
      <Circle cx={x} cy={y} r={17} fill={`url(#glow-${team})`} />
      <Ellipse cx={x} cy={y + 10} rx={9} ry={4} fill="#06070B" opacity={0.7} />
      <Path d={`M${x - 7} ${y + 10}l2.5 -13h9l2.5 13z`} fill="#3E4756" stroke="#0A0C12" strokeWidth={1} />
      <Path d={`M${x - 6} ${y - 3}h12l-2 -4h-8z`} fill="#5C687C" stroke="#0A0C12" strokeWidth={1} />
      <Path d={`M${x} ${y - 17}l4.5 6.5 -4.5 5.5 -4.5 -5.5z`} fill={c} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={0.8} />
    </G>
  );
}

function Base({ at: [x, y], team }: { at: MapPoint; team: 'blue' | 'red' }) {
  const c = team === 'blue' ? '#4CC9FF' : '#FF5A5A';
  return (
    <G>
      <Circle cx={x} cy={y} r={52} fill={`url(#glow-${team})`} />
      <Circle cx={x} cy={y} r={27} fill="#232A36" stroke="#566277" strokeWidth={2} />
      <Circle cx={x} cy={y} r={19} fill="#171C26" stroke={c} strokeOpacity={0.7} strokeWidth={1.2} />
      <Path d={`M${x} ${y - 25}l9 14 -9 21 -9 -21z`} fill={c} stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={1} />
      <Path d={`M${x} ${y - 25}l-9 14 9 21z`} fill="#FFFFFF" fillOpacity={0.25} />
    </G>
  );
}

/** The ground: drawn once, never re-rendered while units move. */
export const BattleMap = memo(function BattleMap() {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${MAP_W} ${MAP_H}`} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="ground" x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor="#23505C" />
          <Stop offset="0.35" stopColor="#294A36" />
          <Stop offset="0.65" stopColor="#35473A" />
          <Stop offset="1" stopColor="#5A3038" />
        </LinearGradient>
        <LinearGradient id="water" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#2A7F9E" />
          <Stop offset="0.5" stopColor="#1D5C7C" />
          <Stop offset="1" stopColor="#2A7F9E" />
        </LinearGradient>
        <RadialGradient id="glow-blue">
          <Stop offset="0" stopColor="#38BDF8" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#38BDF8" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="glow-red">
          <Stop offset="0" stopColor="#EF4444" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#EF4444" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="shade" cx="50%" cy="50%" r="72%">
          <Stop offset="0.6" stopColor="#05060A" stopOpacity={0} />
          <Stop offset="1" stopColor="#05060A" stopOpacity={0.6} />
        </RadialGradient>
      </Defs>
      <Rect width={MAP_W} height={MAP_H} fill="#090B12" />
      <Polygon points="40,14 560,14 588,42 588,358 560,386 40,386 12,358 12,42" fill="url(#ground)" stroke="#4A5466" strokeWidth={5} />
      <Polygon points="40,14 560,14 588,42 588,358 560,386 40,386 12,358 12,42" fill="none" stroke="#8592A8" strokeOpacity={0.35} strokeWidth={1.2} />

      <Path d={RIVER} stroke="#0B2230" strokeWidth={50} fill="none" strokeLinecap="round" />
      <Path d={RIVER} stroke="url(#water)" strokeWidth={42} fill="none" strokeLinecap="round" />
      <Path d={RIVER} stroke="#7FD6EE" strokeOpacity={0.22} strokeWidth={2} fill="none" strokeDasharray="26 34" strokeLinecap="round" />

      {LANES.map((d) => (
        <G key={d}>
          <Path d={d} stroke="#12161D" strokeWidth={29} fill="none" />
          <Path d={d} stroke="#5E5D50" strokeWidth={23} fill="none" />
          <Path d={d} stroke="#8A8670" strokeOpacity={0.55} strokeWidth={11} fill="none" />
        </G>
      ))}

      {([toMap(MAP_SPOTS.pit_top), toMap(MAP_SPOTS.pit_bottom)] as MapPoint[]).map(([x, y]) => (
        <G key={x}>
          <Ellipse cx={x} cy={y} rx={34} ry={25} fill="#0D1B26" stroke="#5B6880" strokeWidth={3} />
          <Ellipse cx={x} cy={y} rx={24} ry={16} fill="#1A3140" stroke="#7C5CFF" strokeOpacity={0.35} strokeWidth={1.2} />
        </G>
      ))}
      {[...CAMPS, ...CAMPS.map(mirror)].map(([x, y]) => (
        <G key={`${x}-${y}`}>
          <Circle cx={x} cy={y} r={8} fill="#0D1512" stroke="#6E7B4A" strokeOpacity={0.7} strokeWidth={1.3} />
          <Circle cx={x} cy={y} r={3} fill="#B7A34A" fillOpacity={0.8} />
        </G>
      ))}
      {[0, 1].map((side) => (
        <G key={side} transform={side ? `rotate(180 ${MAP_W / 2} ${MAP_H / 2})` : undefined}>
          {WALLS.map((d) => <Path key={`s${d}`} d={d} fill="#0A0D12" fillOpacity={0.6} transform={side ? 'translate(-2 -4)' : 'translate(2 4)'} />)}
          {WALLS.map((d) => <Path key={d} d={d} fill="#56617A" stroke="#93A1BC" strokeOpacity={0.6} strokeWidth={1.2} strokeLinejoin="round" />)}
        </G>
      ))}
      {[...TREES, ...TREES.map(([x, y, r]): [number, number, number] => [MAP_W - x, MAP_H - y, r])].map(([x, y, r], i) => (
        <G key={`${x}-${y}`}>
          <Circle cx={x + 1.5} cy={y + 2.5} r={r} fill="#07100C" fillOpacity={0.6} />
          <Circle cx={x} cy={y} r={r} fill={i % 3 ? '#2C5440' : '#4A3A6B'} />
          <Circle cx={x - r * 0.25} cy={y - r * 0.3} r={r * 0.55} fill={i % 3 ? '#3E7356' : '#6A549A'} />
        </G>
      ))}
      {BUSHES.map(([x, y]) => (
        <G key={`${x}-${y}`}>
          <Ellipse cx={x} cy={y} rx={17} ry={9} fill="#1F5A3A" stroke="#4FA373" strokeOpacity={0.8} strokeWidth={1.2} />
          <Path d={`M${x - 11} ${y + 3}l3 -9 3 8 4 -11 3 11 4 -8 3 9`} stroke="#7CCB97" strokeWidth={1.4} fill="none" strokeLinejoin="round" />
        </G>
      ))}

      <Base at={toMap(MAP_SPOTS.base)} team="blue" />
      <Base at={toMap(MAP_SPOTS.their_base)} team="red" />
      {TOWERS.map((p) => <Tower key={`b${p[0]}`} at={p} team="blue" />)}
      {TOWERS.map((p) => <Tower key={`r${p[0]}`} at={mirror(p)} team="red" />)}
      <Rect width={MAP_W} height={MAP_H} fill="url(#shade)" />
    </Svg>
  );
});
