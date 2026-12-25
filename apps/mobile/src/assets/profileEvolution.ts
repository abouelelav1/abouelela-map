/** The evolution pack's pictures: transparent layers (two stages on a sheet) and the ten cards. `layerCell` finds a layer on them. */
export const PROFILE_EVOLUTION_ASSETS: { layers: readonly number[]; cards: number } = {
  layers: [
    require('../../assets/profile_evolution/layers-0.webp') as number,
    require('../../assets/profile_evolution/layers-1.webp') as number,
    require('../../assets/profile_evolution/layers-2.webp') as number,
    require('../../assets/profile_evolution/layers-3.webp') as number,
    require('../../assets/profile_evolution/layers-4.webp') as number,
  ],
  cards: require('../../assets/profile_evolution/cards.webp') as number,
};
