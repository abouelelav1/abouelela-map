import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { SHEETS, type EvolutionStage } from '@/domain/cosmetics/evolution';

import { Backlight, MagicCircle } from './AvatarStage';
import { EvolutionSprite } from './EvolutionSprite';
import { Bolts } from './ItemUpgradeVFX';
import { useLoop, useMotionAllowed } from './motion';
import { Particles } from './Particles';

/** The whole character of one evolution stage: he breathes on his circle, among the stage's own lights. */
export const EvolutionFigure = memo(function EvolutionFigure({ stage, width, height, label }: { stage: EvolutionStage; width: number; height: number; label: string }) {
  const { glow, primary } = stage.colors;
  const breath = useLoop(2300, useMotionAllowed(), true);
  const breathing = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + breath.value * 0.008 }, { scaleY: 1 + breath.value * 0.018 }] }));
  const body = Math.min(width, height / SHEETS.characters.ratio);
  return (
    <View style={[styles.root, { width, height }]} accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none">
      <Backlight color={primary} width={width} height={height} />
      {stage.magicCircle ? <MagicCircle color={glow} width={width} bottom={height * 0.09} /> : null}
      <Animated.View style={[styles.body, { left: (width - body) / 2 }, breathing]}>
        <EvolutionSprite stage={stage.stage} picture="character" width={body} />
      </Animated.View>
      {stage.particles.count > 0 ? <Particles kind={stage.particles.kind} color={glow} width={width} height={height} count={stage.particles.count} /> : null}
      {stage.bolts > 0 ? <Bolts count={stage.bolts} color={glow} width={width} height={height} /> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { direction: 'ltr' },
  // The feet stay on the ground while the chest rises.
  body: { position: 'absolute', bottom: 0, transformOrigin: 'bottom' },
});
