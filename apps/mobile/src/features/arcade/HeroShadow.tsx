import { Image } from 'expo-image';
import { View } from 'react-native';

import { HERO_SHADOWS, SHADOW_GRID, SHADOW_SHEETS } from '@/assets/heroShadows.generated';

/** One hero's shadow, cut out of its sheet. Draws nothing for a hero without one. */
export function HeroShadow({ id, size, label }: { id: string; size: number; label?: string }) {
  const place = HERO_SHADOWS[id];
  if (!place) return null;
  const [sheet, column, row] = place;
  const side = size * SHADOW_GRID;
  return (
    // LTR keeps the sheet's left edge on the left in Arabic too.
    <View style={{ width: size, height: size, overflow: 'hidden', direction: 'ltr' }} accessible={Boolean(label)} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}>
      <Image source={SHADOW_SHEETS[sheet]} style={{ position: 'absolute', left: -column * size, top: -row * size, width: side, height: side }} contentFit="fill" allowDownscaling={false} accessible={false} />
    </View>
  );
}
