import { Image } from 'expo-image';
import { memo } from 'react';
import { View } from 'react-native';

import { PACK_SHEETS, packArt } from '@/domain/cosmetics/pack';

const SHEETS = [require('../../../assets/cosmetics/skins.webp') as number, require('../../../assets/cosmetics/extras.webp') as number];

/** One picture of a cosmetics pack, as large as fits the box, in its middle. */
export const PackSprite = memo(function PackSprite({ art, width, height, tint }: { art: string; width: number; height: number; tint?: string }) {
  const cell = packArt(art);
  if (!cell) return null;
  const scale = Math.min(width / cell.width, height / cell.height);
  const sheet = PACK_SHEETS[cell.sheet]!;
  return (
    // LTR keeps the sheet's left edge on the left in Arabic too.
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center', direction: 'ltr' }}>
      <View style={{ width: cell.width * scale, height: cell.height * scale, overflow: 'hidden' }}>
        <Image
          source={SHEETS[cell.sheet]}
          style={{ position: 'absolute', left: -cell.x * scale, top: -cell.y * scale, width: sheet.width * scale, height: sheet.height * scale }}
          contentFit="fill"
          allowDownscaling={false}
          tintColor={tint}
          accessible={false}
        />
      </View>
    </View>
  );
});
