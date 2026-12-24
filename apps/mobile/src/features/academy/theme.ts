/**
 * Look of the academy, taken from the owner's original project (owner decision 2026-12-24: keep its own
 * design). Colour meaning: gold = Pro / next action, blue = your team, red = enemy, green = jungle.
 */
export const ac = {
  ink: '#0E211C',
  forest: '#173F2E',
  forest2: '#215240',
  moss: '#2F6E3F',
  mossLight: '#4B9455',
  mint: '#CFE3D0',
  paper: '#EDF4EA',
  surface: '#FBFDF9',
  line: '#C4D5C4',
  muted: '#47604F',
  gold: '#EDB51C',
  red: '#F54A39',
  redDeep: '#B3271A',
  redSoft: '#FBDCD6',
  blue: '#0750AC',
  blueLight: '#3F8CF0',
  river: '#6FB4C9',
  lane: '#DCEBD2',
  bush: '#8CC06F',
  monster: '#2B6F86',
} as const;

export const acFont = {
  display: 'Lalezar_400Regular',
  regular: 'Vazirmatn_400Regular',
  semibold: 'Vazirmatn_600SemiBold',
  bold: 'Vazirmatn_700Bold',
} as const;

export const acRadius = 8;
