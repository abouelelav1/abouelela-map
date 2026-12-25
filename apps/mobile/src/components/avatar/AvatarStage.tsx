import type { CosmeticPreviewConfig } from '@abouelela/shared';
import { Image } from 'expo-image';
import { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Line, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { RARITY_COLORS, warriorTier, type Loadout } from '@/domain/cosmetics/catalog';
import { FIGURE, stageLayers, type StageLayer } from '@/domain/cosmetics/stage';

import { GearSprite } from './GearSprite';
import { useDecorAllowed, useLoop, useMotionAllowed } from './motion';
import { Particles } from './Particles';
import { SkinFigure } from './SkinFigure';

const WARRIOR = require('../../../assets/avatar/shadow-warrior.webp') as number;
const HEIGHT = FIGURE.height + 26;
/** Height of the stage for a width of 1, and the line every character stands on, as a share of it from the bottom. */
export const STAGE_RATIO = HEIGHT / FIGURE.width;
export const STAGE_FEET = 0.075;
/** The boots end above the bottom of the warrior's picture; he and his gear go down by this much to stand on the line. */
const WARRIOR_DROP = 0.06;

/** The shadow warrior wearing the loadout layer by layer, on his glowing circle unless the scene has its own floor. */
export const AvatarStage = memo(function AvatarStage({ loadout, width, label, circle = true }: { loadout: Loadout; width: number; label?: string; circle?: boolean }) {
  const scale = width / FIGURE.width;
  const height = HEIGHT * scale;
  const tier = warriorTier(loadout);
  if (loadout.skin)
    return (
      <View style={styles.root} accessible={Boolean(label)} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} pointerEvents="none">
        <SkinFigure item={loadout.skin} width={width} height={height} circle={circle} />
      </View>
    );
  const glow = loadout.aura?.previewConfig.glow ?? (tier === 'common' ? '#A855F7' : RARITY_COLORS[tier].stops[0]);
  return (
    <View style={[styles.root, { width, height }]} accessible={Boolean(label)} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} pointerEvents="none">
      <Backlight color={glow} width={width} height={height} />
      {circle ? <MagicCircle color={glow} width={width * 0.86} bottom={height * 0.075} /> : null}
      <View style={[StyleSheet.absoluteFill, { transform: [{ translateY: height * WARRIOR_DROP }] }]}>
      {stageLayers(loadout, 'behind').map((l) => (
        <Layer key={l.item.slug} layer={l} scale={scale} />
      ))}
      <Image source={WARRIOR} style={{ position: 'absolute', left: 0, top: 0, width, height: FIGURE.height * scale }} contentFit="fill" accessible={false} />
      {stageLayers(loadout, 'front').map((l) => (
        <Layer key={l.item.slug} layer={l} scale={scale} />
      ))}
      </View>
      <Particles kind="embers" color={glow} width={width} height={height * 0.9} count={12} />
    </View>
  );
});

function Layer({ layer, scale }: { layer: StageLayer; scale: number }) {
  const { item, box, type, flip } = layer;
  const motion: CosmeticPreviewConfig['animationConfig'] = item.previewConfig.animationConfig;
  const kind = motion?.kind;
  const amplitude = motion?.amplitude ?? (kind === 'sway' || kind === 'float' ? 4 : 0.05);
  const swing = useLoop(motion?.durationMs ?? 2400, useMotionAllowed() && Boolean(kind), true);
  const size = box.width * scale;
  const moving = useAnimatedStyle(() => {
    const v = swing.value;
    const base = type === 'aura' ? 0.62 : 1;
    if (kind === 'sway') return { opacity: base, transform: [{ rotate: `${(v - 0.5) * 2 * amplitude}deg` }] };
    if (kind === 'float') return { opacity: base, transform: [{ translateY: -v * amplitude }] };
    if (kind === 'flap') return { opacity: base, transform: [{ scaleX: 1 - v * amplitude }, { scaleY: 1 + (v * amplitude) / 2 }] };
    if (kind === 'pulse') return { opacity: base * (0.75 + v * 0.25), transform: [{ scale: 1 + v * amplitude }] };
    return { opacity: base, transform: [] };
  });
  const shine = useAnimatedStyle(() => ({ opacity: swing.value * 0.3 }));
  return (
    <Animated.View renderToHardwareTextureAndroid style={[styles.layer, { left: box.x * scale, top: box.y * scale, width: size, height: size }, moving]}>
      <View style={flip ? styles.flip : undefined}>
        <GearSprite item={item} size={size} />
        {kind === 'shimmer' ? (
          <Animated.View style={[StyleSheet.absoluteFill, shine]}>
            <GearSprite item={item} size={size} tint={item.previewConfig.stops?.[0] ?? '#FFFFFF'} />
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  );
}

export function Backlight({ color, width, height }: { color: string; width: number; height: number }) {
  const id = `bl${useId().replace(/:/g, '')}`;
  const swing = useLoop(2600, useDecorAllowed(), true);
  const breathing = useAnimatedStyle(() => ({ opacity: 0.75 + swing.value * 0.25 }));
  return (
    <Animated.View renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, breathing]}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.5} />
            <Stop offset="0.6" stopColor={color} stopOpacity={0.14} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={width / 2} cy={height * 0.5} rx={width / 2} ry={height * 0.5} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** A turning rune circle, laid flat under the feet. */
export function MagicCircle({ color, width, bottom }: { color: string; width: number; bottom: number }) {
  const turn = useLoop(24000, useDecorAllowed());
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
  const c = 100;
  const at = (deg: number, r: number) => [c + Math.cos((deg * Math.PI) / 180) * r, c + Math.sin((deg * Math.PI) / 180) * r] as const;
  const triangle = (from: number) => [0, 120, 240].map((d) => at(from + d, 66).join(',')).join(' ');
  return (
    <View style={[styles.circle, { width, height: width, bottom: bottom - width / 2, left: '50%', marginLeft: -width / 2 }]}>
      <Animated.View renderToHardwareTextureAndroid style={spin}>
        <Svg width={width} height={width} viewBox="0 0 200 200">
          <Circle cx={c} cy={c} r={96} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={3} />
          <Circle cx={c} cy={c} r={90} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1} />
          <Circle cx={c} cy={c} r={68} fill="none" stroke={color} strokeWidth={2} />
          <Circle cx={c} cy={c} r={34} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.5} />
          <Polygon points={triangle(0)} fill="none" stroke={color} strokeWidth={1.6} />
          <Polygon points={triangle(60)} fill="none" stroke={color} strokeWidth={1.6} />
          <G>
            {Array.from({ length: 24 }, (_, i) => {
              const [x1, y1] = at(i * 15, 72);
              const [x2, y2] = at(i * 15 + (i % 3 === 0 ? 5 : 0), i % 2 ? 80 : 86);
              return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={i % 3 === 0 ? 3 : 1.6} />;
            })}
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { direction: 'ltr' },
  layer: { position: 'absolute' },
  flip: { transform: [{ scaleX: -1 }] },
  circle: { position: 'absolute', transform: [{ scaleY: 0.28 }] },
});
