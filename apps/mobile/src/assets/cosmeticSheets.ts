/**
 * The one registry of cosmetics pictures: static `require()`s, so they travel in an over-the-air update.
 * Ten skins, frames, nameplates and badges and their icons are on five sheets instead of 76 files, because
 * Expo refuses an update of more than 1000 files. `assets/cosmetics/index.json` says where each one is;
 * both are written by scripts/make-cosmetics-sheets.py. The ten evolution stages have their own sheets
 * (`assets/profile_evolution`, scripts/make-evolution-sheets.py).
 */
export const cosmeticSheets: Readonly<Record<string, number>> = {
  skins: require('../../assets/cosmetics/skins.webp') as number,
  extras: require('../../assets/cosmetics/extras.webp') as number,
  'skins-2': require('../../assets/cosmetics/skins-2.webp') as number,
  'extras-2': require('../../assets/cosmetics/extras-2.webp') as number,
  icons: require('../../assets/cosmetics/icons.webp') as number,
};
