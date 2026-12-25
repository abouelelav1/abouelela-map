import type { SHEETS } from '@/domain/cosmetics/evolution';

/** The evolution pack's pictures, on three sheets. `evolutionPlace` finds a stage's picture on them. */
export const PROFILE_EVOLUTION_ASSETS: Record<keyof typeof SHEETS, number> = {
  characters: require('../../assets/profile_evolution/characters.webp') as number,
  cards: require('../../assets/profile_evolution/cards.webp') as number,
  parts: require('../../assets/profile_evolution/parts.webp') as number,
};
