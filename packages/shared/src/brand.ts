/**
 * MOBA PRO â€” Unified Visual Identity & Design Tokens
 * Single source of truth shared between Mobile (Expo) and Web Admin (Next.js).
 */
export const MOBA_PRO_BRAND = {
  name: 'MOBA PRO',
  taglineAr: 'ظ…ظ†طµط© ط§ط­طھط±ط§ظپ ظ…ظˆط¨ط§ظٹظ„ ظ„ظٹط¬ظ†ط¯ط² ظˆط§ظ„ط¨ط·ظˆظ„ط§طھ',
  taglineEn: 'Competitive MLBB Intelligence & Tournaments',
  colors: {
    obsidian: '#09090F',
    surface: '#141222',
    surfaceDeep: '#12101E',
    elevated: '#1C1930',
    line: '#2A2444',
    primary: '#7C3AED',
    primaryHover: '#9333EA',
    primaryDeep: '#4C1D95',
    gold: '#F59E0B',
    goldHighlight: '#FBBF24',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    faint: '#64748B',
    success: '#10B981',
    danger: '#EF4444',
    warning: '#F59E0B',
  },
  gradients: {
    canvas: ['#16102B', '#09090F'] as const,
    highlightCard: ['#7C3AED', '#4C1D95'] as const,
    goldTier: ['#FBBF24', '#B45309'] as const,
  },
  radii: {
    card: 16,
    tile: 12,
    pill: 999,
  },
} as const;

export type MobaProColorKey = keyof typeof MOBA_PRO_BRAND.colors;