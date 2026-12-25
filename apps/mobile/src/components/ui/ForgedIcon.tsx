import { useId, type ReactNode } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

export type ForgedIconName = 'academy' | 'lanes' | 'leaderboard' | 'achievements';

const DARK = '#2A1805';

/** Each glyph is drawn on a 100 × 100 grid; `g` is the forged-gold fill. */
const GLYPH: Record<ForgedIconName, (g: string) => ReactNode> = {
  academy: (g) => (
    <>
      <Path d="M34 50 V63 Q50 74 66 63 V50 L50 58 Z" fill={g} stroke={DARK} strokeWidth={1.5} />
      <Polygon points="50,29 82,44 50,59 18,44" fill={g} stroke={DARK} strokeWidth={1.5} />
      <Polygon points="50,33 73,44 50,40 27,44" fill="#FFF3C4" opacity={0.55} />
      <Path d="M76 47 V64" stroke="#FFD66B" strokeWidth={3} strokeLinecap="round" />
      <Circle cx={76} cy={67} r={4} fill="#FFD66B" stroke={DARK} strokeWidth={1} />
    </>
  ),
  lanes: (g) => (
    <>
      <Rect x={27} y={27} width={46} height={46} rx={4} fill="#12261F" stroke={g} strokeWidth={3} />
      <Path d="M33 34 Q50 46 67 66" stroke="#3FA7C9" strokeWidth={5} fill="none" opacity={0.75} />
      <Path d="M34 64 V38 Q34 34 38 34 H64" stroke={g} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M36 66 H62 Q66 66 66 62 V36" stroke={g} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M35 65 L65 35" stroke={g} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={34.5} cy={65.5} r={6} fill="#3F8CF0" stroke="#0B1530" strokeWidth={1.5} />
      <Circle cx={65.5} cy={34.5} r={6} fill="#F54A39" stroke="#300B0B" strokeWidth={1.5} />
    </>
  ),
  leaderboard: (g) => (
    <>
      <Path d="M22 55 H40 V74 H22 Z" fill="#B8C1CE" stroke={DARK} strokeWidth={1.5} />
      <Path d="M60 61 H78 V74 H60 Z" fill="#C2703A" stroke={DARK} strokeWidth={1.5} />
      <Path d="M39 46 H61 V74 H39 Z" fill={g} stroke={DARK} strokeWidth={1.5} />
      <Path d="M48 53 L51.5 51 V67" stroke={DARK} strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Polygon points="37,41 34,25 43,32 50,21 57,32 66,25 63,41" fill={g} stroke={DARK} strokeWidth={1.5} strokeLinejoin="round" />
      <Circle cx={50} cy={35} r={2.8} fill="#A855F7" />
    </>
  ),
  achievements: (g) => (
    <>
      <Path d="M36 22 H47 L53 44 H42 Z" fill="#7C3AED" stroke="#1D0B40" strokeWidth={1.5} />
      <Path d="M64 22 H53 L47 44 H58 Z" fill="#9F67FF" stroke="#1D0B40" strokeWidth={1.5} />
      <Circle cx={50} cy={58} r={19} fill={g} stroke={DARK} strokeWidth={1.5} />
      <Circle cx={50} cy={58} r={14} fill="none" stroke={DARK} strokeOpacity={0.45} strokeWidth={1.5} />
      <Polygon points="50,46.5 53.4,53.8 61.4,54.7 55.5,60.1 57.1,68 50,64 42.9,68 44.5,60.1 38.6,54.7 46.6,53.8" fill="#FFF3C4" stroke={DARK} strokeWidth={1} />
    </>
  ),
};

const hex = (r: number) => Array.from({ length: 6 }, (_, i) => `${50 + r * Math.cos((Math.PI / 3) * i - Math.PI / 2)},${50 + r * Math.sin((Math.PI / 3) * i - Math.PI / 2)}`).join(' ');

/** Drawn icon in the look of the bundled 3D set: forged-gold rim, violet core, gold glyph. For tools without artwork. */
export function ForgedIcon({ name, size = 48 }: { name: ForgedIconName; size?: number }) {
  const id = useId().replace(/:/g, '');
  const gold = `url(#g${id})`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`g${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#FFE9A3" />
          <Stop offset="0.45" stopColor="#E9A923" />
          <Stop offset="1" stopColor="#8A5410" />
        </LinearGradient>
        <LinearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#8A8F99" />
          <Stop offset="1" stopColor="#24262E" />
        </LinearGradient>
        <RadialGradient id={`c${id}`} cx="50%" cy="38%" r="65%">
          <Stop offset="0" stopColor="#4C2A8C" />
          <Stop offset="1" stopColor="#120A24" />
        </RadialGradient>
      </Defs>
      <Polygon points={hex(49)} fill={`url(#s${id})`} stroke="#0B0C10" strokeWidth={1.5} />
      <Polygon points={hex(44)} fill={gold} />
      <Polygon points={hex(39)} fill={`url(#c${id})`} stroke="#0B0C10" strokeWidth={1.5} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        return <Circle key={i} cx={50 + 43 * Math.cos(a)} cy={50 + 43 * Math.sin(a)} r={3.4} fill="#FFE9A3" stroke="#3A2608" strokeWidth={1} />;
      })}
      <G>{GLYPH[name](gold)}</G>
    </Svg>
  );
}
