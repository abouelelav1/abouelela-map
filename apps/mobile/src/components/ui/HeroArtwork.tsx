import type { Hero, HeroRole } from '@abouelela/shared';
import { Image } from 'expo-image';
import { useId, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { resolveAsset } from '@/assets';
import { useLocalized } from '@/hooks/useLocalized';
import { stripDirectionMarks } from '@/lib/rtl';
import { colors, roleColors } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

/** Large role silhouettes drawn in a 100×100 box (original artwork). */
const ROLE_SILHOUETTES: Record<HeroRole, string> = {
  tank: 'M50 8 L84 22 V48 C84 70 69 86 50 94 C31 86 16 70 16 48 V22 Z',
  fighter: 'M20 14 L50 44 L80 14 L86 20 L56 50 L86 80 L80 86 L50 56 L20 86 L14 80 L44 50 L14 20 Z',
  assassin: 'M50 4 L62 46 L50 60 L38 46 Z M34 64 H66 L62 70 H38 Z M46 70 H54 V96 H46 Z',
  mage: 'M50 6 L60 36 L92 38 L66 58 L76 90 L50 72 L24 90 L34 58 L8 38 L40 36 Z',
  marksman: 'M50 10 A40 40 0 1 1 49.9 10 Z M50 26 A24 24 0 1 0 50.1 26 Z M47 0 H53 V30 H47 Z M47 70 H53 V100 H47 Z M0 47 H30 V53 H0 Z M70 47 H100 V53 H70 Z',
  support: 'M50 90 C30 76 10 60 10 38 C10 24 21 14 34 14 C42 14 47 18 50 24 C53 18 58 14 66 14 C79 14 90 24 90 38 C90 60 70 76 50 90 Z',
};

interface HeroArtworkProps {
  hero: Pick<Hero, 'id' | 'name' | 'roles'> & { imageUrl?: string | null };
  width: number;
  height: number;
  /** `circle` portraits clip to a circle; `banner` fills a rectangle (hero header). */
  shape?: 'circle' | 'banner';
  /** Draw the name monogram in the SVG fallback (turn off under a large title). Default true. */
  monogram?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Multi-layer hero artwork. Image order: bundled `assets/images/heroes/<id>-banner` (banner shape
 * only) → `heroes/<id>` portrait (owner drop-in, then the game icon pack — circles only) → remote
 * `imageUrl`. Without any of them it
 * renders a dramatic SVG composition: role-coloured radial backdrop, rune rings, energy slashes,
 * the role silhouette and a Rajdhani monogram. A broken image falls back to the SVG as well.
 */
export function HeroArtwork({ hero, width, height, shape = 'circle', monogram = true, style }: HeroArtworkProps) {
  const banner = shape === 'banner';
  const portrait = resolveAsset('hero', hero.id, hero.imageUrl);
  // The game-pack portrait is a small (192 px) round icon: stretched across a banner it turns blurry,
  // so banners use only full-size art (a banner drop-in, an owner portrait or a remote image).
  const resolved = banner ? (resolveAsset('heroBanner', hero.id) ?? (portrait?.origin === 'game' ? null : portrait)) : portrait;
  const sourceKey = `${hero.id}:${shape}:${hero.imageUrl ?? ''}`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const showImage = resolved !== null && failedKey !== sourceKey;
  const radius = shape === 'circle' ? Math.min(width, height) / 2 : 0;

  return (
    <View style={[{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.background }, style]}>
      {!showImage || resolved.origin === 'remote' ? (
        <FallbackArt hero={hero} width={width} height={height} shape={shape} monogram={monogram} />
      ) : null}
      {showImage ? (
        <Image
          source={resolved.source}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={banner ? 'center' : 'top'}
          transition={resolved.origin === 'remote' ? 220 : 0}
          cachePolicy="memory-disk"
          onError={() => setFailedKey(sourceKey)}
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </View>
  );
}

function FallbackArt({ hero, width, height, shape, monogram }: Omit<HeroArtworkProps, 'style'>) {
  const l = useLocalized();
  const uid = useId().replace(/:/g, '');
  const primary = hero.roles[0] ?? 'fighter';
  const secondary = hero.roles[1] ?? primary;
  const c1 = roleColors[primary];
  const c2 = roleColors[secondary];
  const initials = stripDirectionMarks(l(hero.name)).slice(0, 2).toUpperCase();
  // Deterministic per-hero variation so every fallback looks distinct.
  const seed = [...hero.id].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
  const tilt = (seed % 40) - 20;
  const banner = shape === 'banner';
  const size = Math.min(width, height);
  const cx = banner ? width * 0.68 : width / 2;
  const cy = banner ? height * 0.46 : height / 2;
  const silhouette = banner ? size * 0.78 : size * 0.62;

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={`bg${uid}`} cx={banner ? '68%' : '50%'} cy="40%" r={banner ? '75%' : '70%'}>
          <Stop offset="0" stopColor={c1} stopOpacity={0.55} />
          <Stop offset="0.45" stopColor={c2} stopOpacity={0.22} />
          <Stop offset="1" stopColor="#09090F" stopOpacity={1} />
        </RadialGradient>
        <LinearGradient id={`sil${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c1} stopOpacity={0.95} />
          <Stop offset="1" stopColor={c2} stopOpacity={0.25} />
        </LinearGradient>
        <LinearGradient id={`slash${uid}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#FBBF24" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#FBBF24" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#9333EA" stopOpacity={0} />
        </LinearGradient>
      </Defs>

      <Rect x={0} y={0} width={width} height={height} fill={`url(#bg${uid})`} />

      {/* Rune rings */}
      <G opacity={0.35}>
        {[0.46, 0.36, 0.26].map((k, i) => (
          <Circle
            key={k}
            cx={cx}
            cy={cy}
            r={size * k}
            stroke={i === 1 ? '#FBBF24' : c1}
            strokeWidth={i === 1 ? 1 : 1.5}
            strokeDasharray={i === 0 ? '2 6' : i === 1 ? '14 8' : undefined}
            fill="none"
          />
        ))}
      </G>

      {/* Energy slashes */}
      <G transform={`rotate(${tilt} ${cx} ${cy})`} opacity={0.9}>
        <Rect x={cx - size * 0.7} y={cy - size * 0.18} width={size * 1.4} height={Math.max(1.5, size * 0.018)} fill={`url(#slash${uid})`} />
        <Rect x={cx - size * 0.55} y={cy + size * 0.22} width={size * 1.1} height={Math.max(1, size * 0.01)} fill={`url(#slash${uid})`} />
      </G>

      {/* Role silhouette */}
      <G
        transform={`translate(${cx - silhouette / 2}, ${cy - silhouette / 2}) scale(${silhouette / 100})`}
        opacity={0.9}
      >
        <Path d={ROLE_SILHOUETTES[primary]} fill={`url(#sil${uid})`} fillRule="evenodd" stroke={c1} strokeWidth={1.2} strokeOpacity={0.8} />
      </G>

      {/* Sparks */}
      {[0, 1, 2, 3].map((i) => {
        const angle = ((seed + i * 83) % 360) * (Math.PI / 180);
        const r = size * (0.32 + ((seed + i * 17) % 10) / 60);
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const s = Math.max(2, size * 0.025);
        return <Polygon key={i} points={`${x},${y - s} ${x + s * 0.4},${y} ${x},${y + s} ${x - s * 0.4},${y}`} fill="#FBBF24" opacity={0.75} />;
      })}

      {/* Monogram */}
      {monogram ? (
      <SvgText
        x={cx}
        y={cy + size * (banner ? 0.1 : 0.12)}
        fontSize={size * (banner ? 0.26 : 0.34)}
        fontFamily={fontFamilyFor('rajdhani', '700')}
        fontWeight="700"
        fill="#F8FAFC"
        fillOpacity={0.92}
        stroke="#09090F"
        strokeWidth={Math.max(1, size * 0.012)}
        textAnchor="middle"
        letterSpacing={1}
      >
        {initials}
      </SvgText>
      ) : null}
    </Svg>
  );
}
