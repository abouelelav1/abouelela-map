import { useId, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

/** Arena artwork, drawn in code so it stays sharp and needs no downloaded picture. 100 × 100 grid. */
export type ArenaArt = 'coin' | 'chest' | 'chestOpen' | 'gamepad' | 'dice' | 'reaction' | 'cards' | 'wheel' | 'voice' | 'versus' | 'gem' | 'xp';

const D = '#1B1030';
const pip = (x: number, y: number) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={4} fill={D} />;
const slice = (i: number, n: number, r: number) => {
  const p = (k: number) => {
    const a = (k / n) * 2 * Math.PI - Math.PI / 2;
    return `${50 + Math.cos(a) * r} ${50 + Math.sin(a) * r}`;
  };
  return `M50 50 L${p(i)} A${r} ${r} 0 0 1 ${p(i + 1)} Z`;
};

const DRAW: Record<ArenaArt, (gold: string, violet: string) => ReactNode> = {
  coin: (g) => (
    <>
      <Circle cx={50} cy={53} r={40} fill="#7A4305" />
      <Circle cx={50} cy={49} r={40} fill={g} />
      <Circle cx={50} cy={49} r={30} fill="none" stroke="#8A4F08" strokeOpacity={0.6} strokeWidth={3} />
      <Polygon points="50,28 57,43 73,45 61,56 64,72 50,64 36,72 39,56 27,45 43,43" fill="#FFF3C4" stroke="#8A4F08" strokeWidth={2} strokeLinejoin="round" />
    </>
  ),
  chest: (g, v) => (
    <>
      <Path d="M14 46 Q14 22 36 22 H64 Q86 22 86 46 V50 H14 Z" fill={v} stroke={D} strokeWidth={2.5} />
      <Rect x={14} y={48} width={72} height={34} rx={4} fill="#4C1D95" stroke={D} strokeWidth={2.5} />
      <Path d="M14 44 H86 V54 H14 Z M26 23 H35 V82 H26 Z M65 23 H74 V82 H65 Z" fill={g} stroke={D} strokeWidth={1.5} />
      <Rect x={41} y={42} width={18} height={20} rx={4} fill="#FFF3C4" stroke={D} strokeWidth={2} />
      <Circle cx={50} cy={50} r={3.4} fill={D} />
      <Path d="M48.6 51 H51.4 V57 H48.6 Z" fill={D} />
    </>
  ),
  chestOpen: (g, v) => (
    <>
      <Path d="M50 46 L8 4 H92 Z" fill="#FFD66B" opacity={0.28} />
      <Path d="M16 40 L24 14 H76 L84 40 Z" fill={v} stroke={D} strokeWidth={2.5} />
      <Path d="M20 46 Q30 32 42 40 Q50 28 60 40 Q72 32 80 46 Z" fill={g} />
      <Rect x={14} y={46} width={72} height={38} rx={4} fill="#4C1D95" stroke={D} strokeWidth={2.5} />
      <Path d="M14 46 H86 V55 H14 Z M26 46 H35 V84 H26 Z M65 46 H74 V84 H65 Z" fill={g} stroke={D} strokeWidth={1.5} />
    </>
  ),
  gamepad: (g) => (
    <>
      <Path d="M30 36 H70 Q86 36 90 60 Q93 80 82 81 Q75 81 68 69 H32 Q25 81 18 81 Q7 80 10 60 Q14 36 30 36 Z" fill={g} stroke={D} strokeWidth={2.5} />
      <Path d="M31 46 H37 V52 H43 V58 H37 V64 H31 V58 H25 V52 H31 Z" fill={D} />
      <Circle cx={66} cy={50} r={4.5} fill={D} />
      <Circle cx={75} cy={58} r={4.5} fill={D} />
      <Path d="M50 32 L36 12 L42 10 L50 22 L58 10 L64 12 Z" fill={g} stroke={D} strokeWidth={2} />
    </>
  ),
  dice: (g) => (
    <>
      <G transform="rotate(-12 36 62)">
        <Rect x={13} y={39} width={46} height={46} rx={9} fill={g} stroke={D} strokeWidth={2.5} />
        {[pip(25, 51), pip(47, 51), pip(36, 62), pip(25, 73), pip(47, 73)]}
      </G>
      <G transform="rotate(14 68 34)">
        <Rect x={48} y={14} width={40} height={40} rx={8} fill={g} stroke={D} strokeWidth={2.5} />
        {[pip(58, 24), pip(68, 34), pip(78, 44)]}
      </G>
    </>
  ),
  reaction: (g, v) => (
    <>
      <Circle cx={42} cy={52} r={30} fill="none" stroke={v} strokeWidth={5} />
      <Circle cx={42} cy={52} r={16} fill="none" stroke={g} strokeWidth={4} />
      <Circle cx={42} cy={52} r={5} fill={g} />
      <Path d="M42 12 V26 M42 78 V92 M2 52 H16 M68 52 H82" stroke={v} strokeWidth={5} strokeLinecap="round" />
      <Polygon points="78,4 56,40 70,40 62,62 90,28 75,28" fill={g} stroke={D} strokeWidth={2.5} strokeLinejoin="round" />
    </>
  ),
  cards: (g, v) => (
    <>
      <G transform="rotate(14 66 52)">
        <Rect x={44} y={18} width={42} height={62} rx={6} fill="#3B1A78" stroke={v} strokeWidth={3} />
        <Polygon points="65,34 76,49 65,64 54,49" fill={v} />
      </G>
      <G transform="rotate(-12 34 52)">
        <Rect x={13} y={20} width={42} height={62} rx={6} fill="#2A1805" stroke={g} strokeWidth={3} />
        <Polygon points="34,33 39,45 51,46 42,54 45,67 34,60 23,67 26,54 17,46 29,45" fill={g} />
      </G>
    </>
  ),
  wheel: (g, v) => (
    <>
      <Circle cx={50} cy={52} r={44} fill={g} stroke={D} strokeWidth={2} />
      <G y={2}>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Path key={i} d={slice(i, 8, 36)} fill={i % 2 ? v : '#FFD66B'} stroke={D} strokeWidth={1.5} />)}</G>
      <Circle cx={50} cy={52} r={10} fill={g} stroke={D} strokeWidth={2.5} />
      <Polygon points="50,22 41,2 59,2" fill="#F43F5E" stroke={D} strokeWidth={2} />
    </>
  ),
  voice: (g, v) => (
    <>
      <Rect x={38} y={12} width={24} height={44} rx={12} fill={g} stroke={D} strokeWidth={2.5} />
      <Path d="M28 44 Q28 68 50 68 Q72 68 72 44 M50 68 V84 M36 86 H64" stroke={g} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M18 34 V60 M8 42 V52 M82 34 V60 M92 42 V52" stroke={v} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  versus: (g) => (
    <>
      <Polygon points="60,2 34,54 50,54 38,98 70,42 53,42" fill={g} stroke={D} strokeWidth={3} strokeLinejoin="round" />
    </>
  ),
  gem: (g, v) => (
    <>
      <Polygon points="28,18 72,18 90,42 50,88 10,42" fill={v} stroke="#E9D5FF" strokeWidth={3} strokeLinejoin="round" />
      <Path d="M10 42 H90 M28 18 L36 42 L50 88 L64 42 L72 18 M36 42 L50 18 L64 42" stroke="#E9D5FF" strokeOpacity={0.7} strokeWidth={2.5} fill="none" />
      <Circle cx={80} cy={16} r={4} fill={g} />
    </>
  ),
  xp: (g, v) => (
    <>
      <Polygon points="50,6 88,24 82,68 50,94 18,68 12,24" fill="#2E1065" stroke={v} strokeWidth={5} strokeLinejoin="round" />
      <Polygon points="56,22 32,54 47,54 42,78 68,44 53,44" fill={g} stroke={D} strokeWidth={2} strokeLinejoin="round" />
    </>
  ),
};

export function ArenaIcon({ name, size }: { name: ArenaArt; size: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFE9A8" />
            <Stop offset="0.45" stopColor="#FBBF24" />
            <Stop offset="1" stopColor="#B45309" />
          </LinearGradient>
          <LinearGradient id={`v${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#C4A1FF" />
            <Stop offset="1" stopColor="#6D28D9" />
          </LinearGradient>
        </Defs>
        {DRAW[name](`url(#g${id})`, `url(#v${id})`)}
      </Svg>
    </View>
  );
}
