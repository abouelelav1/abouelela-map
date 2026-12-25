/** What each upgrade level (+1 to +10) looks like. Pure: the drawing lives in `ItemUpgradeVFX`. */
export const MAX_UPGRADE = 10;

export interface UpgradeEffects {
  /** 0–1: strength of the light that sweeps across. */
  shimmer: number;
  /** 0–1: strength of the pulsing glow. */
  glow: number;
  sparks: number;
  /** Lines of energy. */
  bolts: number;
  /** Full halo and the gold MAX badge. */
  max: boolean;
}

/** Effects add up: a stronger level keeps what the weaker ones had. */
export function upgradeEffects(level: number): UpgradeEffects {
  const n = Number.isFinite(level) ? Math.max(0, Math.min(MAX_UPGRADE, Math.floor(level))) : 0;
  return {
    shimmer: n === 0 ? 0 : Math.min(1, 0.3 + n * 0.1),
    glow: n < 4 ? 0 : Math.min(1, 0.4 + (n - 4) * 0.1),
    sparks: n < 4 ? 0 : 4 + (n - 4),
    bolts: n < 7 ? 0 : Math.min(4, n - 5),
    max: n === MAX_UPGRADE,
  };
}

/** A jagged line inside a 100 × 100 box. The same seed always gives the same line. */
export function boltPoints(seed: number): string {
  const part = (v: number) => v - Math.floor(v);
  const angle = seed * 2.399963;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  return Array.from({ length: 7 }, (_, i) => {
    const along = (i / 6) * 84 - 42;
    const off = i === 0 || i === 6 ? 0 : (part((seed + 1) * (i + 1) * 0.7548776662) - 0.5) * 24;
    return `${(50 + dx * along - dy * off).toFixed(1)},${(50 + dy * along + dx * off).toFixed(1)}`;
  }).join(' ');
}

/** 0–1 brightness of a bolt at `t` of the loop: two short flashes, each bolt at its own time. */
export function boltFlash(t: number, index: number, count: number): number {
  'worklet';
  const own = t + index / count;
  const p = own - Math.floor(own);
  if (p < 0.12) return 1 - p / 0.12;
  if (p > 0.18 && p < 0.34) return 0.8 * (1 - (p - 0.18) / 0.16);
  return 0;
}
