/**
 * Look of the academy: the app's dark palette (owner decision 2026-12-25, replaces the old green one).
 * Colour meaning: gold = next action, right answer and "now"; purple = sections and progress;
 * blue = your team; red = enemy and mistakes.
 */
export const ac = {
  bg: '#09090F',
  panel: '#141222',
  panel2: '#231D3F',
  arena: '#0D0B18',
  line: '#2A2444',
  text: '#F8FAFC',
  soft: '#CFC8EC',
  muted: '#94A3B8',
  purple: '#7C3AED',
  purpleLight: '#A78BFA',
  gold: '#F59E0B',
  goldLight: '#FBBF24',
  goldSoft: '#2A1F0D',
  red: '#EF4444',
  redDeep: '#F87171',
  redSoft: '#331320',
  blue: '#0284C7',
  blueLight: '#38BDF8',
  river: '#1B7BA6',
  lane: '#5A5672',
  bush: '#7C5CFF',
  monster: '#155E82',
  turtle: '#2BA6C9',
  /** Lines of the drawn creatures: dark lines would vanish on the dark arena. */
  outline: '#B9ACF5',
  /** Ground of the map. */
  jungle: '#17142B',
  jungleOn: '#33276A',
  tree: '#2B2250',
} as const;

export const acFont = {
  display: 'Cairo_800ExtraBold',
  regular: 'Cairo_400Regular',
  semibold: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
} as const;

export const acRadius = 8;
