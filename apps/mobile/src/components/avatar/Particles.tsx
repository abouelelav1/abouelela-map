import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { makeParticles, particleAt, type Particle, type ParticleKind } from '@/domain/cosmetics/stage';

import { useDecorAllowed, useLiteEffects, useLoop } from './motion';

interface ParticlesProps {
  kind: ParticleKind;
  color: string;
  width: number;
  height: number;
  count?: number;
}

/** Small lights over a cover or a stage. One clock moves them all. */
export const Particles = memo(function Particles({ kind, color, width, height, count = 14 }: ParticlesProps) {
  const clock = useLoop(kind === 'stars' ? 6000 : 11000, useDecorAllowed());
  const lite = useLiteEffects();
  const list = useMemo(() => makeParticles(count), [count]);
  if (width <= 0 || lite) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} pointerEvents="none">
      {list.map((p, i) => (
        <Dot key={i} p={p} kind={kind} color={color} width={width} height={height} clock={clock} />
      ))}
    </View>
  );
});

function Dot({ p, kind, color, width, height, clock }: { p: Particle; kind: ParticleKind; color: string; width: number; height: number; clock: SharedValue<number> }) {
  const moving = useAnimatedStyle(() => {
    const at = particleAt(kind, p, clock.value);
    return { opacity: at.opacity, transform: [{ translateX: at.x * width }, { translateY: at.y * height }] };
  });
  return <Animated.View renderToHardwareTextureAndroid style={[styles.dot, { width: p.size, height: p.size, borderRadius: p.size, backgroundColor: color, boxShadow: `0px 0px ${p.size * 2}px ${color}` }, moving]} />;
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', direction: 'ltr' },
  dot: { position: 'absolute', left: 0, top: 0 },
});
