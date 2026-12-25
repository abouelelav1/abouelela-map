import type { CosmeticItem } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { packArt } from '@/domain/cosmetics/pack';

import { useLoop, useMotionAllowed } from './motion';
import { PackSprite } from './PackSprite';

/** The player's name on a decorated plate, with a light that crosses it. Without a plate, the name alone. */
export function Nameplate({ item, width = 190, children }: { item?: CosmeticItem | null; width?: number; children: ReactNode }) {
  const art = item?.previewConfig.art;
  const cell = packArt(art);
  const loop = useLoop(3200, useMotionAllowed() && Boolean(cell));
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: (Math.min(1, loop.value * 1.6) * 1.5 - 0.4) * width }, { rotate: '18deg' }] }));
  if (!cell || !art) return <>{children}</>;
  const height = (width * cell.height) / cell.width;
  return (
    <View style={[styles.plate, { width, height }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <PackSprite art={art} width={width} height={height} />
        {/* The light stays on the plate's own face, inside its ornaments. */}
        <View style={[styles.face, { left: width * 0.14, right: width * 0.14, top: height * 0.32, bottom: height * 0.3 }]}>
          <Animated.View style={[styles.sweep, { width: width * 0.16, height: height * 2 }, sweep]}>
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </View>
      </View>
      <View style={[styles.name, { maxWidth: width * 0.68 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { alignItems: 'center', justifyContent: 'center' },
  // The tint keeps a light name readable on the gold and pink plates.
  face: { position: 'absolute', overflow: 'hidden', direction: 'ltr', borderRadius: 4, backgroundColor: 'rgba(9,9,15,0.45)' },
  sweep: { position: 'absolute', left: 0, top: '-50%' },
  name: { alignItems: 'center' },
});
