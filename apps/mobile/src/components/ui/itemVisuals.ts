import type { Ionicons } from '@expo/vector-icons';
import type { ItemCategory } from '@abouelela/shared';

import { colors, roleColors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Icon + accent per item category — the fallback when an item has no bundled icon. */
export const ITEM_CATEGORY_VISUALS: Record<ItemCategory, { icon: IconName; color: string }> = {
  attack: { icon: 'flame', color: roleColors.fighter },
  magic: { icon: 'sparkles', color: roleColors.mage },
  defense: { icon: 'shield', color: roleColors.tank },
  movement: { icon: 'footsteps', color: colors.success },
  jungle: { icon: 'leaf', color: '#84CC16' },
  roam: { icon: 'eye-off', color: roleColors.support },
};
