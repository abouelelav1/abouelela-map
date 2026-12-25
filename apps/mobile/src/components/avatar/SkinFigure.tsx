import type { CosmeticItem } from '@abouelela/shared';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { SKIN_GROUND, skinScale } from '@/domain/cosmetics/pack';

import { Backlight, MagicCircle } from './AvatarStage';
import { useLoop, useMotionAllowed } from './motion';
import { PackSprite } from './PackSprite';
import { Particles } from './Particles';

/** A whole-character skin on the same light, circle and particles as the warrior. It stands in for him and his gear. */
export const SkinFigure = memo(function SkinFigure({ item, width, height, circle = true }: { item: CosmeticItem; width: number; height: number; circle?: boolean }) {
  const { art, layerAssetUrl, glow = '#A855F7', particles = 'embers' } = item.previewConfig;
  const breath = useLoop(2400, useMotionAllowed(), true);
  const breathing = useAnimatedStyle(() => ({ transform: [{ translateY: -breath.value * 4 }, { scaleY: 1 + breath.value * 0.018 }] }));
  const tall = height * 0.98 * skinScale(art);
  const wide = width * skinScale(art);
  return (
    <View style={{ width, height }}>
      <Backlight color={glow} width={width} height={height} />
      {circle ? <MagicCircle color={glow} width={width * 0.92} bottom={height * 0.075} /> : null}
      <Animated.View style={[styles.body, { bottom: height * 0.07 - tall * (1 - SKIN_GROUND), left: (width - wide) / 2, width: wide, height: tall }, breathing]}>
        {layerAssetUrl ? <Image source={{ uri: layerAssetUrl }} style={StyleSheet.absoluteFill} contentFit="contain" contentPosition="bottom" accessible={false} /> : <PackSprite art={art ?? ''} width={wide} height={tall} />}
      </Animated.View>
      <Particles kind={particles} color={glow} width={width} height={height * 0.92} count={18} />
    </View>
  );
});

const styles = StyleSheet.create({ body: { position: 'absolute', transformOrigin: 'bottom' } });
