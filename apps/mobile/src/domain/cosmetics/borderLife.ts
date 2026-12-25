/** How each still border moves: the colour of its light, what drifts round it, and how fast. Pure. */
import type { ParticleKind } from './stage';

export interface BorderLifeStyle {
  color: string;
  particles: ParticleKind | null;
  /** One run of the light, with the rest after it. */
  durationMs: number;
}

const LIFE: Readonly<Record<string, BorderLifeStyle>> = {
  'frame-common': { color: '#E2E8F0', particles: null, durationMs: 5200 },
  'frame-rare': { color: '#7DD3FC', particles: null, durationMs: 4800 },
  'frame-epic': { color: '#C4B5FD', particles: 'stars', durationMs: 4400 },
  'frame-legendary': { color: '#FDBA74', particles: 'embers', durationMs: 4000 },
  'frame-mythic': { color: '#FDA4AF', particles: 'embers', durationMs: 3600 },
  'frame-sssr': { color: '#FDE68A', particles: 'stars', durationMs: 3200 },
  'border-cyber': { color: '#22D3EE', particles: 'sparks', durationMs: 2800 },
  'border-dragon': { color: '#FB923C', particles: 'embers', durationMs: 3600 },
  'border-frost': { color: '#E0F2FE', particles: 'snow', durationMs: 4200 },
  'border-mecha': { color: '#38BDF8', particles: 'sparks', durationMs: 3000 },
  'border-pharaoh': { color: '#FDE047', particles: 'stars', durationMs: 4200 },
  'border-pirate': { color: '#34D399', particles: 'embers', durationMs: 4400 },
  'border-sakura': { color: '#FBCFE8', particles: 'snow', durationMs: 4600 },
  'border-sssr': { color: '#FDE68A', particles: 'stars', durationMs: 3200 },
  'border-valkyrie': { color: '#FEF3C7', particles: 'stars', durationMs: 4000 },
  'border-void': { color: '#D8B4FE', particles: 'stars', durationMs: 3400 },
  'crimson-flame': { color: '#FCA5A5', particles: 'embers', durationMs: 3600 },
  'cyber-purple': { color: '#C4B5FD', particles: 'sparks', durationMs: 3000 },
  'emerald-void': { color: '#6EE7B7', particles: 'embers', durationMs: 4000 },
  'mythic-gold': { color: '#FDE68A', particles: 'stars', durationMs: 3600 },
  'polished-steel': { color: '#F1F5F9', particles: null, durationMs: 4800 },
};
const USUAL: BorderLifeStyle = { color: '#FFFFFF', particles: 'stars', durationMs: 4200 };
export const hasBorderLife = (art: string): boolean => Object.hasOwn(LIFE, art);
export const borderLife = (art: string): BorderLifeStyle => (hasBorderLife(art) ? LIFE[art]! : USUAL);

/** Where stones twinkle, as shares of the picture: corners and sides, on the metal and not on the photo. */
export const SPARK_PLACES: readonly { x: number; y: number }[] = [
  { x: 0.5, y: 0.13 },
  { x: 0.84, y: 0.24 },
  { x: 0.16, y: 0.76 },
  { x: 0.86, y: 0.72 },
  { x: 0.15, y: 0.27 },
  { x: 0.5, y: 0.88 },
];

/** Place (0–1) of the light at `t` of the loop: it crosses in the first 45 % and then rests, unseen. */
export function sweepAt(t: number): { x: number; opacity: number } {
  'worklet';
  const x = Math.min(1, t / 0.45);
  return { x, opacity: t < 0.45 ? Math.min(1, Math.sin(x * Math.PI) * 1.6) : 0 };
}

/** Brightness (0–1) of spark `i`: one short flash each per loop, one after the other. */
export function sparkAt(t: number, i: number): number {
  'worklet';
  const shifted = t - i / 6 + 1;
  const own = shifted - Math.floor(shifted);
  return own < 0.22 ? Math.sin((own / 0.22) * Math.PI) : 0;
}
