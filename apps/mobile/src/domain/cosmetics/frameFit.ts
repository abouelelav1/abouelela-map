/**
 * Where a border's picture is open, as shares of its square (left, top, right, bottom), measured from the
 * artwork's own transparency. The openings are neither the same size nor in the middle, so each photo is
 * placed by its own border's numbers. A test keeps this list equal to the catalogue.
 */
type Opening = readonly [number, number, number, number];

/** One gear sheet drawing in six colours. */
const GEAR: Opening = [0.121, 0.113, 0.82, 0.852];
const SQUARE: Readonly<Record<string, Opening>> = {
  'frame-common': GEAR,
  'frame-rare': GEAR,
  'frame-epic': GEAR,
  'frame-legendary': GEAR,
  'frame-mythic': GEAR,
  'frame-sssr': GEAR,
  'border-cyber': [0.195, 0.237, 0.8, 0.828],
  'border-dragon': [0.205, 0.228, 0.782, 0.823],
  'border-frost': [0.205, 0.25, 0.79, 0.823],
  'border-mecha': [0.242, 0.275, 0.755, 0.797],
  'border-pharaoh': [0.242, 0.29, 0.757, 0.807],
  'border-pirate': [0.24, 0.273, 0.767, 0.8],
  'border-sakura': [0.228, 0.292, 0.767, 0.795],
  'border-sssr': [0.228, 0.287, 0.77, 0.807],
  'border-valkyrie': [0.25, 0.292, 0.752, 0.79],
  'border-void': [0.233, 0.282, 0.755, 0.795],
};
/** The round pictures in assets/images/borders, by slug. */
const ROUND: Readonly<Record<string, Opening>> = {
  'crimson-flame': [0.168, 0.171, 0.831, 0.834],
  'cyber-purple': [0.177, 0.178, 0.822, 0.823],
  'emerald-void': [0.195, 0.198, 0.804, 0.807],
  'mythic-gold': [0.208, 0.209, 0.791, 0.791],
  'polished-steel': [0.159, 0.16, 0.84, 0.84],
};
/**
 * Moving frames with tall ornaments, by art name: the photo's diameter and centre as shares of the picture,
 * and the picture's side as a share of a usual frame's box. The picture gets that whole room, so it covers no text.
 * `wide` is width over height, for a picture that is not a square. `roomy` is `side` where nothing stands beside the
 * photo: the wings spread and the photo keeps its full size.
 */
const ORNATE: Readonly<Record<string, { photo: number; x: number; y: number; side: number; wide?: number; roomy?: number }>> = {
  border_queen_of_ice: { photo: 0.56, x: 0.5, y: 0.48, side: 1.1 },
  border_admin: { photo: 0.43, x: 0.5, y: 0.48, side: 1.16 },
  border_haneen: { photo: 0.33, x: 0.5, y: 0.496, side: 1.5, wide: 1.6, roomy: 3.12 / 1.36 },
};
/** A picture an admin uploaded: nothing is known about it. */
const UNKNOWN: Opening = [0.15, 0.15, 0.85, 0.85];

/** The box of an avatar with a border, for a photo of size 1. */
export const FRAME_BOX = 1.36;
/** The opening fills this much of the box with every border, so photos look the same size. */
const TARGET = 0.61;
/** The photo reaches a little under the border, so no gap shows. */
const UNDER = 1.05;

export interface FrameFit {
  /** Side of the photo. It is in the middle of the box. */
  photo: number;
  /** Side and offset of the border's picture, which puts its opening in the middle of the box. */
  art: number;
  /** Height of a moving frame's picture; the others are squares. */
  tall?: number;
  left: number;
  top: number;
}

export const isOrnate = (art: string | null | undefined): boolean => Object.hasOwn(ORNATE, art ?? '');
/** A border with wings, which wants a line of its own. */
export const isWide = (art: string | null | undefined): boolean => isOrnate(art) && ORNATE[art!]!.roomy !== undefined;
export const hasOpening = (art: string | null | undefined): boolean => isOrnate(art) || Object.hasOwn(SQUARE, art ?? '') || Object.hasOwn(ROUND, art ?? '');

/** Places photo and border in a box of `outer`. `art` is the square border's art name or the round one's slug. */
export function fitFrame(art: string | null | undefined, outer: number): FrameFit {
  const [l, t, r, b] = SQUARE[art ?? ''] ?? ROUND[art ?? ''] ?? UNKNOWN;
  const open = Math.max(r - l, b - t);
  const side = (outer * TARGET) / open;
  return { photo: outer * TARGET * UNDER, art: side, left: outer / 2 - ((l + r) / 2) * side, top: outer / 2 - ((t + b) / 2) * side };
}

/** A moving frame's picture is the whole box; `left` and `top` place the photo in it. */
export function fitOrnate(art: string, outer: number, roomy = false): FrameFit {
  const o = ORNATE[art]!;
  const side = outer * (roomy ? (o.roomy ?? o.side) : o.side);
  const photo = side * o.photo;
  const tall = side / (o.wide ?? 1);
  return { photo, art: side, tall, left: o.x * side - photo / 2, top: o.y * tall - photo / 2 };
}
