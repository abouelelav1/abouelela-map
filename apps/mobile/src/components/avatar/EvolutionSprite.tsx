import { Image } from 'expo-image';
import { memo } from 'react';
import { View } from 'react-native';

import { PROFILE_EVOLUTION_ASSETS } from '@/assets/profileEvolution';
import { CARD_SHEET, LAYER_SHEETS, figureLayers, partWindow, type LayerCell, type PartSlot } from '@/domain/cosmetics/evolution';

/** A stage's whole card, for the switcher. */
export const EvolutionCard = memo(function EvolutionCard({ stage, width }: { stage: number; width: number }) {
  const { columns, rows, ratio } = CARD_SHEET;
  const height = width * ratio;
  const n = stage - 1;
  return (
    // LTR keeps the sheet's left edge on the left in Arabic too.
    <View style={{ width, height, overflow: 'hidden', direction: 'ltr' }}>
      <Image
        source={PROFILE_EVOLUTION_ASSETS.cards}
        style={{ position: 'absolute', left: -(n % columns) * width, top: -Math.floor(n / columns) * height, width: width * columns, height: height * rows }}
        contentFit="fill"
        allowDownscaling={false}
        accessible={false}
      />
    </View>
  );
});

/** One transparent layer, cut out of its sheet and put at its place on the shared canvas. */
export const LayerSprite = memo(function LayerSprite({ cell, scale, left = 0, top = 0 }: { cell: LayerCell; scale: number; left?: number; top?: number }) {
  const sheet = LAYER_SHEETS[cell.sheet]!;
  return (
    <View style={{ position: 'absolute', left: (cell.left - left) * scale, top: (cell.top - top) * scale, width: cell.width * scale, height: cell.height * scale, overflow: 'hidden', direction: 'ltr' }}>
      <Image
        source={PROFILE_EVOLUTION_ASSETS.layers[cell.sheet]}
        style={{ position: 'absolute', left: -cell.x * scale, top: -cell.y * scale, width: sheet.width * scale, height: sheet.height * scale }}
        contentFit="fill"
        allowDownscaling={false}
        accessible={false}
      />
    </View>
  );
});

const NOTHING = { helmet: null, armor: null, weapon: null, wings: null } as const;

/** One piece of a stage as a square icon. */
export const PartIcon = memo(function PartIcon({ stage, slot, size }: { stage: number; slot: PartSlot; size: number }) {
  const window = partWindow(stage, slot);
  if (!window) return null;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden', direction: 'ltr' }}>
      {figureLayers({ ...NOTHING, [slot]: stage })
        .filter((l) => l.name !== 'base')
        .map((l) => (
          <LayerSprite key={l.key} cell={l.cell} scale={size / window.size} left={window.left} top={window.top} />
        ))}
    </View>
  );
});
