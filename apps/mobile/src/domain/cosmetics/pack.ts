/** Pictures of the bundled cosmetics packs, by an item's `art`. Written by scripts/make-cosmetics-sheets.py. */
import index from '../../../assets/cosmetics/index.json';

export interface PackArt {
  sheet: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const ART = index.art as Readonly<Record<string, PackArt>>;
export const PACK_SHEETS: readonly { width: number; height: number }[] = index.sheets.map(([width, height]) => ({ width: width!, height: height! }));
export const PACK_ART_NAMES = Object.keys(ART);
export const packArt = (name: string | undefined): PackArt | null => (name && Object.hasOwn(ART, name) ? ART[name]! : null);
/** Where the feet stand on a skin's picture, as a share of its height. */
export const SKIN_GROUND = 870 / 900;
