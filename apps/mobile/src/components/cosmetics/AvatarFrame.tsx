import type { CosmeticPreviewConfig, CosmeticRarity } from '@abouelela/shared';
import { Image } from 'expo-image';
import { useEffect, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { localAsset, type AssetSource } from '@/assets';
import { GearSprite } from '@/components/avatar/GearSprite';
import { FRAME_BOX, fitFrame, fitOrnate, isOrnate, type FrameFit } from '@/domain/cosmetics/frameFit';
import { colors } from '@/theme';

import { AnimatedAvatarBorder, type BorderIntensity } from './AnimatedAvatarBorder';
import { BorderLife } from './BorderLife';

const DEFAULT_STOPS = ['#475569', '#2A2444'] as const;

interface AvatarFrameProps {
  size: number;
  config?: CosmeticPreviewConfig | null;
  rarity?: CosmeticRarity;
  /** Cosmetic slug: a bundled `assets/images/borders/<slug>.png` replaces the drawn frame. */
  slug?: string | null;
  /** `compact` in lists: moving frames stand still. */
  intensity?: BorderIntensity;
  /** Nothing stands beside the photo, so a winged border may spread to its full width. */
  roomy?: boolean;
  children: ReactNode;
}

/**
 * Player avatar inside a cosmetic frame: gradient ring + glow halo + ornament layer
 * (crown, circuit, flame, void, laurel). Animated frames slowly rotate their ornament
 * ring on the UI thread (Reanimated), so the avatar itself never re-renders.
 */
export function AvatarFrame(props: AvatarFrameProps) {
  if (isOrnate(props.config?.art)) return <MovingFrame {...props} art={props.config!.art!} />;
  const image = localAsset('border', props.slug);
  if (image === null && props.config?.shape === 'square') return <SquareFrame {...props} config={props.config} />;
  return image !== null ? <ImageFrame {...props} image={image} /> : <DrawnFrame {...props} />;
}

/** Square forged frame from the gear sheet or a pack, with the picture in the middle of its opening. */
function SquareFrame({ size, children, config, rarity = 'common', intensity }: AvatarFrameProps & { config: CosmeticPreviewConfig }) {
  const outer = size * FRAME_BOX;
  const fit = fitFrame(config.layerAssetUrl ? null : (config.art ?? `frame-${rarity}`), outer);
  return (
    <FittedFrame outer={outer} fit={fit} corner={fit.photo * 0.08} glow={config.glow} art={<BorderLife art={config.art ?? `frame-${rarity}`} size={fit.art} intensity={intensity} draw={(tint) => <GearSprite item={{ type: 'avatar_border', rarity, previewConfig: config }} size={fit.art} tint={tint} />} />}>
      {children}
    </FittedFrame>
  );
}

/** Moving frame: the round photo sits under it, in the middle of its opening. */
function MovingFrame({ size, children, art, intensity, roomy }: AvatarFrameProps & { art: string }) {
  const fit = fitOrnate(art, size * FRAME_BOX, roomy);
  return (
    <View style={{ width: fit.art, height: fit.tall, direction: 'ltr' }}>
      <View style={[styles.avatar, { width: fit.photo, height: fit.photo, borderRadius: fit.photo / 2, top: fit.top, left: fit.left }]}>{children}</View>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <AnimatedAvatarBorder art={art} size={fit.art} tall={fit.tall} intensity={intensity} />
      </View>
    </View>
  );
}

/** Bundled round artwork: avatar in the middle of its opening, transparent PNG frame on top. */
function ImageFrame({ size, children, image, slug, intensity }: AvatarFrameProps & { image: AssetSource }) {
  const outer = size * FRAME_BOX;
  const fit = fitFrame(slug, outer);
  return (
    <FittedFrame outer={outer} fit={fit} corner={fit.photo / 2} art={<BorderLife art={slug ?? ''} size={fit.art} intensity={intensity} draw={(tint) => <Image source={image} style={{ width: fit.art, height: fit.art }} contentFit="contain" tintColor={tint} accessible={false} />} />}>
      {children}
    </FittedFrame>
  );
}

function FittedFrame({ outer, fit, corner, glow, art, children }: { outer: number; fit: FrameFit; corner: number; glow?: string; art: ReactNode; children: ReactNode }) {
  const edge = (outer - fit.photo) / 2;
  return (
    // The artwork is not mirrored in Arabic, so its offsets are not either.
    <View style={{ width: outer, height: outer, direction: 'ltr' }}>
      <View style={[styles.avatar, { width: fit.photo, height: fit.photo, borderRadius: corner, top: edge, left: edge, boxShadow: glow ? `0px 0px 16px ${glow}` : undefined }]}>{children}</View>
      <View style={{ position: 'absolute', left: fit.left, top: fit.top, width: fit.art, height: fit.art }} pointerEvents="none">
        {art}
      </View>
    </View>
  );
}

/**
 * SVG frame used until a border PNG is dropped in: gradient ring + glow halo + ornament layer
 * (crown, circuit, flame, void, laurel). Animated frames slowly rotate their ornament ring.
 */
function DrawnFrame({ size, config, children }: AvatarFrameProps) {
  const uid = useId().replace(/:/g, '');
  const stops = config?.stops ?? [...DEFAULT_STOPS];
  const glowColor = config?.glow ?? stops[0]!;
  const ornament = config?.ornament ?? 'none';
  const outer = size * 1.36;
  const c = outer / 2;
  const ringR = size / 2 + size * 0.05;
  const ringW = Math.max(3, size * 0.07);
  const inner = size - ringW * 0.6;

  const rotation = useSharedValue(0);
  useEffect(() => {
    if (!config?.animated) {
      rotation.value = 0;
      return;
    }
    rotation.value = withRepeat(withTiming(360, { duration: 18000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(rotation);
  }, [config?.animated, rotation]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  return (
    <View style={{ width: outer, height: outer }}>
      {/* Static layer: halo + gradient ring */}
      <Svg width={outer} height={outer} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`halo${uid}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.55" stopColor={glowColor} stopOpacity={0.45} />
            <Stop offset="1" stopColor={glowColor} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`ring${uid}`} x1="0" y1="0" x2="1" y2="1">
            {stops.map((s, i) => (
              <Stop key={`${s}${i}`} offset={stops.length === 1 ? 0 : i / (stops.length - 1)} stopColor={s} />
            ))}
          </LinearGradient>
        </Defs>
        <Circle cx={c} cy={c} r={c} fill={`url(#halo${uid})`} />
        <Circle cx={c} cy={c} r={ringR} stroke={`url(#ring${uid})`} strokeWidth={ringW} fill={colors.background} />
        <Circle cx={c} cy={c} r={ringR - ringW / 2 - 1} stroke="#FFFFFF" strokeOpacity={0.18} strokeWidth={1} fill="none" />
        {ornament === 'crown' ? <Crown c={c} top={c - ringR - ringW * 0.4} size={size} fill={`url(#ring${uid})`} /> : null}
        {ornament === 'laurel' ? <Laurel c={c} r={ringR} size={size} color={stops[0]!} /> : null}
      </Svg>

      {/* Rotating ornament layer */}
      {ornament === 'circuit' || ornament === 'flame' || ornament === 'void' ? (
        <Animated.View style={[StyleSheet.absoluteFill, spin]} pointerEvents="none">
          <Svg width={outer} height={outer}>
            {ornament === 'circuit' ? <Circuit c={c} r={ringR + ringW} color={stops[0]!} /> : null}
            {ornament === 'flame' ? <Flames c={c} r={ringR} size={size} stops={stops} /> : null}
            {ornament === 'void' ? <VoidOrbit c={c} r={ringR + ringW * 1.4} color={stops[0]!} /> : null}
          </Svg>
        </Animated.View>
      ) : null}

      <View
        style={[
          styles.avatar,
          { width: inner, height: inner, borderRadius: inner / 2, top: (outer - inner) / 2, start: (outer - inner) / 2 },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

function Crown({ c, top, size, fill }: { c: number; top: number; size: number; fill: string }) {
  const w = size * 0.42;
  const h = size * 0.2;
  const x = c - w / 2;
  const y = top - h * 0.55;
  const d = `M${x} ${y + h} L${x + w * 0.08} ${y + h * 0.25} L${x + w * 0.3} ${y + h * 0.62} L${c} ${y} L${x + w * 0.7} ${y + h * 0.62} L${x + w * 0.92} ${y + h * 0.25} L${x + w} ${y + h} Z`;
  return (
    <G>
      <Path d={d} fill={fill} stroke="#78350F" strokeWidth={1.2} strokeLinejoin="round" />
      {[0.08, 0.5, 0.92].map((k) => (
        <Circle key={k} cx={x + w * k} cy={k === 0.5 ? y : y + h * 0.25} r={size * 0.025} fill="#FEF3C7" />
      ))}
    </G>
  );
}

function Laurel({ c, r, size, color }: { c: number; r: number; size: number; color: string }) {
  const leaves = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 6; i += 1) {
      const angle = (Math.PI / 2) + side * (0.55 + i * 0.32);
      const x = c + Math.cos(angle) * (r + size * 0.06);
      const y = c + Math.sin(angle) * (r + size * 0.06);
      const rot = (angle * 180) / Math.PI + 90;
      leaves.push(
        <Path
          key={`${side}${i}`}
          d={`M0 0 C${size * 0.04} ${-size * 0.05} ${size * 0.04} ${-size * 0.1} 0 ${-size * 0.12} C${-size * 0.04} ${-size * 0.1} ${-size * 0.04} ${-size * 0.05} 0 0 Z`}
          fill={color}
          opacity={0.85}
          transform={`translate(${x} ${y}) rotate(${rot})`}
        />,
      );
    }
  }
  return <G>{leaves}</G>;
}

function Circuit({ c, r, color }: { c: number; r: number; color: string }) {
  const nodes = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  return (
    <G>
      <Circle cx={c} cy={c} r={r} stroke={color} strokeWidth={1.2} strokeDasharray="10 6 2 6" fill="none" opacity={0.85} />
      {nodes.map((a, i) => {
        const x1 = c + Math.cos(a) * r;
        const y1 = c + Math.sin(a) * r;
        const len = i % 3 === 0 ? 9 : 5;
        const x2 = c + Math.cos(a) * (r + len);
        const y2 = c + Math.sin(a) * (r + len);
        return (
          <G key={a}>
            <Path d={`M${x1} ${y1} L${x2} ${y2}`} stroke={color} strokeWidth={1.5} />
            <Circle cx={x2} cy={y2} r={i % 3 === 0 ? 2.6 : 1.6} fill={color} />
          </G>
        );
      })}
    </G>
  );
}

function Flames({ c, r, size, stops }: { c: number; r: number; size: number; stops: readonly string[] }) {
  const tongues = Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2);
  return (
    <G>
      {tongues.map((a, i) => {
        const h = size * (i % 2 === 0 ? 0.13 : 0.08);
        const base = r + 1;
        const spread = 0.11;
        const p1 = [c + Math.cos(a - spread) * base, c + Math.sin(a - spread) * base];
        const p2 = [c + Math.cos(a + spread) * base, c + Math.sin(a + spread) * base];
        const tip = [c + Math.cos(a + 0.05) * (base + h), c + Math.sin(a + 0.05) * (base + h)];
        return (
          <Polygon
            key={a}
            points={`${p1[0]},${p1[1]} ${tip[0]},${tip[1]} ${p2[0]},${p2[1]}`}
            fill={i % 2 === 0 ? stops[1] ?? stops[0] : stops[0]}
            opacity={0.9}
          />
        );
      })}
    </G>
  );
}

function VoidOrbit({ c, r, color }: { c: number; r: number; color: string }) {
  const motes = Array.from({ length: 5 }, (_, i) => (i / 5) * Math.PI * 2);
  return (
    <G>
      <Circle cx={c} cy={c} r={r} stroke={color} strokeWidth={1} strokeDasharray="1 7" fill="none" opacity={0.9} />
      <Circle cx={c} cy={c} r={r - 4} stroke={color} strokeWidth={0.8} strokeDasharray="30 50" fill="none" opacity={0.5} />
      {motes.map((a, i) => (
        <Circle key={a} cx={c + Math.cos(a) * r} cy={c + Math.sin(a) * r} r={i === 0 ? 4 : 2.4} fill={color} opacity={i === 0 ? 1 : 0.7} />
      ))}
    </G>
  );
}

const styles = StyleSheet.create({
  avatar: { position: 'absolute', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
});
