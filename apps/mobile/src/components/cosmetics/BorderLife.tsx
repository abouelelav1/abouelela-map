import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { useDecorAllowed, useLoop } from '@/components/avatar/motion';
import { Particles } from '@/components/avatar/Particles';
import { SPARK_PLACES, borderLife, sparkAt, sweepAt } from '@/domain/cosmetics/borderLife';

import type { BorderIntensity } from './AnimatedAvatarBorder';

/** Bands on top of each other, [width, strength]: together they fade out at the sides like real light. */
const FULL_LIGHT = [[0.36, 0.12], [0.24, 0.14], [0.14, 0.16], [0.06, 0.26]] as const;
const LIST_LIGHT = [[0.26, 0.16], [0.11, 0.26]] as const;
const SLANT = '22deg';

interface BorderLifeProps {
  /** The border's art name or slug, which picks its colours and particles. */
  art: string;
  size: number;
  intensity?: BorderIntensity;
  /** The border's picture; `tint` paints it in one colour, for the light that runs over it. */
  draw: (tint?: string) => ReactNode;
}

/**
 * Brings a still border to life: a band of light runs over the metal, stones twinkle and its own particles
 * drift. It only moves views on the UI thread, so no new picture is loaded. In lists only the light runs.
 */
export const BorderLife = memo(function BorderLife({ art, size, intensity = 'full', draw }: BorderLifeProps) {
  const on = useDecorAllowed();
  const { color, particles, durationMs } = borderLife(art);
  const clock = useLoop(durationMs, on);
  const full = intensity === 'full';
  return (
    <>
      {draw()}
      {on ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {(full ? FULL_LIGHT : LIST_LIGHT).map(([share, strength]) => (
            <Band key={share} clock={clock} size={size} share={share} strength={strength}>{draw(share < 0.12 ? '#FFFFFF' : color)}</Band>
          ))}
          {full ? SPARK_PLACES.map((_, i) => <Spark key={i} index={i} clock={clock} size={size} color={color} />) : null}
          {full && particles ? <Particles kind={particles} color={color} width={size} height={size} count={7} /> : null}
        </View>
      ) : null}
    </>
  );
});

/** A slanted window that slides over a tinted copy of the picture. The copy slides back by as much, so it stays in place. */
function Band({ clock, size, share, strength, children }: { clock: SharedValue<number>; size: number; share: number; strength: number; children: ReactNode }) {
  const width = size * share;
  const tall = size * 1.6;
  const way = size * 1.7;
  const move = useAnimatedStyle(() => {
    const at = sweepAt(clock.value);
    return { opacity: at.opacity * strength, transform: [{ translateX: (at.x - 0.5) * way }, { rotate: SLANT }] };
  });
  const hold = useAnimatedStyle(() => ({ transform: [{ rotate: `-${SLANT}` }, { translateX: (0.5 - sweepAt(clock.value).x) * way }] }));
  return (
    <Animated.View style={[styles.band, { width, height: tall, left: (size - width) / 2, top: (size - tall) / 2 }, move]}>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, left: (width - size) / 2, top: (tall - size) / 2 }, hold]}>{children}</Animated.View>
    </Animated.View>
  );
}

function Spark({ index, clock, size, color }: { index: number; clock: SharedValue<number>; size: number; color: string }) {
  const place = SPARK_PLACES[index]!;
  const long = Math.max(5, size * 0.11);
  const twinkle = useAnimatedStyle(() => {
    const v = sparkAt(clock.value, index);
    return { opacity: v, transform: [{ scale: 0.4 + v * 0.6 }] };
  });
  return (
    <Animated.View style={[styles.spark, { left: place.x * size - long / 2, top: place.y * size - long / 2, width: long, height: long }, twinkle]}>
      <View style={[styles.ray, { width: long * 0.7, height: Math.max(1, long * 0.1), boxShadow: `0px 0px ${Math.round(long * 0.5)}px ${color}` }]} />
      <View style={[styles.ray, { width: Math.max(1, long * 0.1), height: long }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', overflow: 'hidden' },
  spark: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ray: { position: 'absolute', backgroundColor: '#FFFFFF', borderRadius: 2 },
});
