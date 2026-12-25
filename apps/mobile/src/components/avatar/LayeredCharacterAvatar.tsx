import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { LAYER_CANVAS, evolutionStage, figureLayers, layersReach, type EvolutionMix } from '@/domain/cosmetics/evolution';

import { Backlight, MagicCircle, STAGE_FEET } from './AvatarStage';
import { Bolts } from './ItemUpgradeVFX';
import { LayerSprite } from './EvolutionSprite';
import { useLoop, useMotionAllowed } from './motion';
import { Particles } from './Particles';

/** Lowest point of the boots on the canvas. */
const FEET = 895;
/** Farthest reach of a wing or a sword from the middle, as a share of the box. */
const MAX_HALF = 0.42;

/**
 * The shadow warrior from transparent layers, back to front: light and circle, wings, a long weapon's
 * far end, body, armor, helmet, weapon, then the stage's own lights. All layers share one canvas, so
 * pieces of different stages fit together. The cover is behind this, on the stage's box, and the
 * upgrade effects are around it, in `ItemUpgradeVFX`.
 */
export const LayeredCharacterAvatar = memo(function LayeredCharacterAvatar({ mix, width, height, label, circle = true }: { mix: EvolutionMix; width: number; height: number; label?: string; circle?: boolean }) {
  const motion = useMotionAllowed();
  const breath = useLoop(2300, motion, true);
  const flap = useLoop(1900, motion, true);
  const breathing = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + breath.value * 0.008 }, { scaleY: 1 + breath.value * 0.018 }] }));
  const flapping = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - flap.value * 0.07 }, { scaleY: 1 + flap.value * 0.02 }] }));
  const stage = evolutionStage(mix.look);
  if (!stage) return null;
  const { glow, primary } = stage.colors;
  const ground = height * (1 - STAGE_FEET);
  const layers = figureLayers(mix.parts);
  // As wide as the skins at most: the slots beside him and the shop's edge no longer cut his wings.
  const scale = Math.min(ground / FEET, (width * MAX_HALF) / Math.max(1, layersReach(layers)));
  const tall = FEET * scale;
  const draw = (wings: boolean) => layers.filter((l) => (l.name === 'wings') === wings).map((l) => <LayerSprite key={l.key} cell={l.cell} scale={scale} />);
  return (
    <View style={[styles.root, { width, height }]} accessible={Boolean(label)} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} pointerEvents="none">
      <Backlight color={primary} width={width} height={height} />
      {circle && stage.magicCircle ? <MagicCircle color={glow} width={width} bottom={height * STAGE_FEET} /> : null}
      <Animated.View style={[styles.body, { left: (width - LAYER_CANVAS.width * scale) / 2, width: LAYER_CANVAS.width * scale, top: ground - tall, height: tall }, breathing]}>
        <Animated.View style={[StyleSheet.absoluteFill, flapping]}>{draw(true)}</Animated.View>
        {draw(false)}
      </Animated.View>
      {stage.particles.count > 0 ? <Particles kind={stage.particles.kind} color={glow} width={width} height={height} count={stage.particles.count} /> : null}
      {stage.bolts > 0 ? <Bolts count={stage.bolts} color={glow} width={width} height={height} /> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { direction: 'ltr' },
  // The feet stay on the ground while the chest rises.
  body: { position: 'absolute', transformOrigin: 'bottom' },
});
