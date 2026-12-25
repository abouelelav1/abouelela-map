import type { CosmeticPreviewConfig } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { useLoop, useMotionAllowed } from './motion';
import { Particles } from './Particles';

/** A living profile cover: a slow ribbon of light with particles in the cover's own colours. */
export function AnimatedCover({ config }: { config: CosmeticPreviewConfig }) {
  const id = `cv${useId().replace(/:/g, '')}`;
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  const swing = useLoop(7000, useMotionAllowed(), true);
  const drift = useAnimatedStyle(() => ({ opacity: 0.7 + swing.value * 0.3, transform: [{ translateX: (swing.value - 0.5) * 26 }, { scale: 1.08 }] }));
  const stops = (config.stops && config.stops.length > 1 ? config.stops : ['#2E1065', '#09090F']) as [string, string, ...string[]];
  const glow = config.glow ?? '#C4B5FD';
  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} pointerEvents="none" onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <LinearGradient colors={stops} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, drift]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 160" preserveAspectRatio="none">
          <Defs>
            <SvgGradient id={id} x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor={glow} stopOpacity={0} />
              <Stop offset="0.6" stopColor={glow} stopOpacity={0.75} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.5} />
            </SvgGradient>
          </Defs>
          {[34, 18, 7, 2].map((thick, i) => (
            <Path key={thick} d="M20 158 C150 150 210 110 268 96 S392 60 372 6" fill="none" stroke={`url(#${id})`} strokeWidth={thick} strokeOpacity={[0.14, 0.2, 0.35, 0.9][i]} strokeLinecap="round" />
          ))}
          <Path d="M150 160 C240 150 330 128 398 84" fill="none" stroke={`url(#${id})`} strokeWidth={3} strokeOpacity={0.45} />
        </Svg>
      </Animated.View>
      <Particles kind={config.particles ?? 'stars'} color={glow} width={w} height={h} count={18} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { overflow: 'hidden', direction: 'ltr' } });
