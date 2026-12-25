import { memo } from 'react';

import { RARITY_COLORS, warriorTier } from '@/domain/cosmetics/catalog';
import { evolutionStage } from '@/domain/cosmetics/evolution';
import type { PlayerLook } from '@/domain/cosmetics/look';

import { AvatarStage, STAGE_RATIO } from './AvatarStage';
import { ItemUpgradeVFX } from './ItemUpgradeVFX';
import { LayeredCharacterAvatar } from './LayeredCharacterAvatar';

export const figureColor = ({ mix, figure }: Pick<PlayerLook, 'mix' | 'figure'>): string =>
  evolutionStage(mix?.look ?? null)?.colors.primary ?? figure.skin?.previewConfig.glow ?? RARITY_COLORS[warriorTier(figure)].stops[0];

/**
 * The player's character, whichever it is: a skin, a stage or the warrior in his gear. All three fill the
 * same box with their feet on the same line, so changing one for another never jumps or cuts.
 */
export const PlayerFigure = memo(function PlayerFigure({ look, width, label, circle = true }: { look: Pick<PlayerLook, 'mix' | 'figure' | 'level'>; width: number; label?: string; circle?: boolean }) {
  const height = width * STAGE_RATIO;
  return (
    <ItemUpgradeVFX level={look.level} color={figureColor(look)} width={width} height={height} variant="figure">
      {look.mix ? <LayeredCharacterAvatar mix={look.mix} width={width} height={height} label={label} circle={circle} /> : <AvatarStage loadout={look.figure} width={width} label={label} circle={circle} />}
    </ItemUpgradeVFX>
  );
});
