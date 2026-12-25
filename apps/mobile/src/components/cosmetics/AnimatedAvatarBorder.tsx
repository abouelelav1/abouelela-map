import { Image } from 'expo-image';
import { memo } from 'react';

import { animatedBorders } from '@/assets/animatedBorders';
import { useDecorAllowed } from '@/components/avatar/motion';

/** `full` moves; `compact` is the still picture, for lists with many frames. */
export type BorderIntensity = 'full' | 'compact';

/** A frame that is a loop of pictures (animated WebP). It stands still on a hidden screen and for less motion. */
export const AnimatedAvatarBorder = memo(function AnimatedAvatarBorder({ art, size, tall = size, intensity = 'full' }: { art: string; size: number; tall?: number; intensity?: BorderIntensity }) {
  const moving = useDecorAllowed() && intensity === 'full';
  const pictures = animatedBorders[art];
  if (!pictures) return null;
  return (
    <Image
      source={moving ? pictures.animated : pictures.still}
      placeholder={pictures.still}
      placeholderContentFit="contain"
      autoplay={moving}
      style={{ width: size, height: tall }}
      contentFit="contain"
      cachePolicy="memory-disk"
      accessible={false}
    />
  );
});
