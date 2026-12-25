/** Places the A / B / C name plates and the objective sign so that they cover no hero and no other sign. */
export interface Point {
  x: number;
  y: number;
}
export interface Size {
  w: number;
  h: number;
}
/** Centre and size. */
export type Plate = Point & Size;

export const PLATE: Size = { w: 60, h: 24 };
export const SIGN: Size = { w: 78, h: 46 };
/** Space kept between a plate and whatever is next to it. */
const GAP = 2;
const EDGE = 3;
const STEPS = 24;

export const overlap = (a: Plate, b: Plate): number =>
  Math.max(0, (a.w + b.w) / 2 - Math.abs(a.x - b.x)) * Math.max(0, (a.h + b.h) / 2 - Math.abs(a.y - b.y));

function place(from: Point, size: Size, board: Size, busy: readonly Plate[]): Plate & { cost: number } {
  let best: Plate | null = null;
  let bestCost = Infinity;
  for (let ring = 0; ring <= 14; ring++) {
    for (let i = 0; i < (ring ? STEPS : 1); i++) {
      const angle = (i / STEPS) * 2 * Math.PI - Math.PI / 2;
      const reach = ring * 9;
      const plate: Plate = {
        ...size,
        x: Math.min(board.w - size.w / 2 - EDGE, Math.max(size.w / 2 + EDGE, from.x + Math.cos(angle) * reach)),
        y: Math.min(board.h - size.h / 2 - EDGE, Math.max(size.h / 2 + EDGE, from.y + Math.sin(angle) * reach)),
      };
      const wide = { ...plate, w: plate.w + GAP * 2, h: plate.h + GAP * 2 };
      const covered = busy.reduce((sum, b) => sum + overlap(wide, b), 0);
      const cost = covered * 50 + Math.hypot(plate.x - from.x, plate.y - from.y);
      if (cost < bestCost) {
        bestCost = cost;
        best = plate;
      }
    }
  }
  return { ...best!, cost: bestCost };
}

const orders = (items: number[]): number[][] => (items.length < 2 ? [items] : items.flatMap((x) => orders(items.filter((y) => y !== x)).map((rest) => [x, ...rest])));

export function layoutLabels(input: { board: Size; heroes: readonly Point[]; heroSize: number; spots: readonly Point[]; sign: Point | null }): { spots: Plate[]; sign: Plate | null } {
  const busy: Plate[] = [
    ...input.heroes.map((h) => ({ ...h, w: input.heroSize, h: input.heroSize })),
    // The dot that marks the exact place stays visible too.
    ...input.spots.map((s) => ({ ...s, w: 14, h: 14 })),
  ];
  // Whoever is placed first gets the best room, so every order is tried and the closest one kept.
  const jobs = [...input.spots.map((from) => ({ from, size: PLATE })), ...(input.sign ? [{ from: input.sign, size: SIGN }] : [])];
  let best: Plate[] = [];
  let bestCost = Infinity;
  for (const order of orders(jobs.map((_, i) => i))) {
    const taken = [...busy];
    const out: Plate[] = [];
    let cost = 0;
    for (const i of order) {
      const { cost: c, ...plate } = place(jobs[i]!.from, jobs[i]!.size, input.board, taken);
      // Squared, so that one far name costs more than two near ones.
      cost += c * c;
      taken.push(plate);
      out[i] = plate;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = out;
    }
  }
  return { spots: best.slice(0, input.spots.length), sign: input.sign ? best[input.spots.length]! : null };
}
