import type { CosmeticItem } from '@abouelela/shared';
import { Image } from 'expo-image';
import { memo } from 'react';
import { View } from 'react-native';

import { packArt } from '@/domain/cosmetics/pack';
import { SHEET_COLUMNS, SHEET_ROWS, sheetCell } from '@/domain/cosmetics/stage';

import { PackSprite } from './PackSprite';

const SHEET = require('../../../assets/avatar/gear.webp') as number;

/** One piece of gear cut out of the sheet, or its own picture when the item has one. */
export const GearSprite = memo(function GearSprite({ item, size, tint }: { item: Pick<CosmeticItem, 'type' | 'rarity' | 'previewConfig'>; size: number; tint?: string }) {
  const { layerAssetUrl, art } = item.previewConfig;
  if (layerAssetUrl) return <Image source={{ uri: layerAssetUrl }} style={{ width: size, height: size }} contentFit="contain" tintColor={tint} accessible={false} />;
  if (packArt(art)) return <PackSprite art={art!} width={size} height={size} tint={tint} />;
  const cell = sheetCell(item.type, item.rarity, art);
  if (!cell) return null;
  return (
    // LTR keeps the sheet's left edge on the left in Arabic too.
    <View style={{ width: size, height: size, overflow: 'hidden', direction: 'ltr' }}>
      <Image
        source={SHEET}
        style={{ position: 'absolute', left: -cell.column * size, top: -cell.row * size, width: size * SHEET_COLUMNS.length, height: size * SHEET_ROWS.length }}
        contentFit="fill"
        allowDownscaling={false}
        tintColor={tint}
        accessible={false}
      />
    </View>
  );
});
