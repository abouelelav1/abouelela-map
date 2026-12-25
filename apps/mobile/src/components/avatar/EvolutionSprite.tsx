import { Image } from 'expo-image';
import { memo } from 'react';
import { View } from 'react-native';

import { PROFILE_EVOLUTION_ASSETS } from '@/assets/profileEvolution';
import { SHEETS, evolutionPlace, type EvolutionPicture } from '@/domain/cosmetics/evolution';

/** One picture of an evolution stage, cut out of its sheet. */
export const EvolutionSprite = memo(function EvolutionSprite({ stage, picture, width }: { stage: number; picture: EvolutionPicture; width: number }) {
  const place = evolutionPlace(stage, picture);
  if (!place) return null;
  const { columns, rows, ratio } = SHEETS[place.sheet];
  const height = width * ratio;
  return (
    // LTR keeps the sheet's left edge on the left in Arabic too.
    <View style={{ width, height, overflow: 'hidden', direction: 'ltr' }}>
      <Image
        source={PROFILE_EVOLUTION_ASSETS[place.sheet]}
        style={{ position: 'absolute', left: -place.column * width, top: -place.row * height, width: width * columns, height: height * rows }}
        contentFit="fill"
        allowDownscaling={false}
        accessible={false}
      />
    </View>
  );
});
