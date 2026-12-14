import type { HeroRole } from '@abouelela/shared';
import Svg, { Circle, Path } from 'react-native-svg';

import { roleColors } from '@/theme';

/** 24×24 glyph paths for each role (original artwork, stroke-based). */
const GLYPHS: Record<HeroRole, string[]> = {
  tank: ['M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z'],
  fighter: ['M5 5l9 9', 'M19 5l-9 9', 'M4 16l4 4', 'M20 16l-4 4', 'M7 13l4 4', 'M17 13l-4 4'],
  assassin: ['M12 2l3 9-3 3-3-3 3-9z', 'M8 15h8', 'M12 14v8'],
  mage: ['M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7L12 3z'],
  marksman: ['M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4'],
  support: ['M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z'],
};

interface RoleIconProps {
  role: HeroRole;
  size?: number;
  color?: string;
  /** Draws the glyph inside a filled circular badge (used on top of hero portraits). */
  badge?: boolean;
}

export function RoleIcon({ role, size = 18, color, badge = false }: RoleIconProps) {
  const tint = color ?? roleColors[role];
  const inset = badge ? 5 : 0;
  return (
    <Svg width={size} height={size} viewBox={`${-inset} ${-inset} ${24 + inset * 2} ${24 + inset * 2}`}>
      {badge ? <Circle cx={12} cy={12} r={12 + inset - 1} fill="#09090F" stroke={tint} strokeWidth={2} /> : null}
      {role === 'marksman' ? <Circle cx={12} cy={12} r={6} stroke={tint} strokeWidth={2} fill="none" /> : null}
      {role === 'marksman' ? <Circle cx={12} cy={12} r={1.6} fill={tint} /> : null}
      {GLYPHS[role].map((d) => (
        <Path
          key={d}
          d={d}
          stroke={tint}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={role === 'tank' || role === 'mage' || role === 'support' ? `${tint}33` : 'none'}
        />
      ))}
    </Svg>
  );
}
