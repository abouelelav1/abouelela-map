import type { CosmeticRarity } from './monetization';

/** The ten evolution stages of the shadow warrior, weakest first: stage 1 is `Common`, stage 10 is `SSSR`. */
export const EVOLUTION_TIERS = ['Common', 'Uncommon', 'Rare', 'SuperRare', 'Epic', 'EpicPlus', 'Legend', 'Mythic', 'MythicPlus', 'SSSR'] as const;
export type EvolutionTier = (typeof EVOLUTION_TIERS)[number];

/** The item rarity each stage belongs to. Neighbours may share one, so the database needs only its six rarities. */
export const EVOLUTION_TIER_RARITY: Record<EvolutionTier, CosmeticRarity> = {
  Common: 'common',
  Uncommon: 'common',
  Rare: 'rare',
  SuperRare: 'rare',
  Epic: 'epic',
  EpicPlus: 'epic',
  Legend: 'legendary',
  Mythic: 'mythic',
  MythicPlus: 'mythic',
  SSSR: 'sssr',
};
