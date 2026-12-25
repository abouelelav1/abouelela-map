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
export const PACK_SHEETS: readonly { width: number; height: number }[] = index.sheets.map(([, width, height]) => ({ width: Number(width), height: Number(height) }));
export const PACK_ART_NAMES = Object.keys(ART);
/** `skins`, `extras`, `skins-2`…: the file of each sheet. */
export const PACK_SHEET_NAMES: readonly string[] = index.sheets.map(([name]) => String(name));
export const packArt = (name: string | undefined): PackArt | null => (name && Object.hasOwn(ART, name) ? ART[name]! : null);
/** Where the feet stand on a skin's picture, as a share of its height. */
export const SKIN_GROUND = 870 / 900;
/** The picture of one of a skin's pieces, for the slots round the character; null when the skin has no such piece. */
export function skinIcon(skinArt: string | undefined, slot: string): string | null {
  const name = `icon-${(skinArt ?? '').replace(/^skin-/, '')}-${slot}`;
  return packArt(name) ? name : null;
}
