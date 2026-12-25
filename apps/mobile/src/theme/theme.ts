/**
 * MOBA PRO — Gaming Premium design tokens (dark mode default).
 * Every color used in the app must come from here; never hard-code hex values in screens.
 */
import type { HeroRole } from '@abouelela/shared';

export const colors = {
  background: '#09090F', // Obsidian Black
  surface: '#14151A', // Gunmetal (cards / elevated)
  surfaceAlt: '#1E2027', // pressed / nested surface
  border: '#30333B',
  /** Thin gold border for featured cards. */
  glowBorder: 'rgba(201, 154, 46, 0.5)',
  /** Dark chip / badge surface with readable text. */
  chip: '#1A1C22',
  primary: '#7C3AED', // Electric Purple
  primaryHover: '#9333EA',
  primaryMuted: 'rgba(124, 58, 237, 0.16)',
  gold: '#F59E0B', // Championship Gold
  goldHighlight: '#FBBF24',
  goldMuted: 'rgba(245, 158, 11, 0.14)',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  success: '#10B981',
  danger: '#EF4444',
  warning: '#F59E0B',
  successMuted: 'rgba(16, 185, 129, 0.14)',
  dangerMuted: 'rgba(239, 68, 68, 0.14)',
  overlay: 'rgba(9, 9, 15, 0.82)',
  skeleton: '#1E2027',
  skeletonHighlight: '#30333B',
  transparent: 'transparent',
} as const;

/**
 * Tactical "forged steel & gold" tokens for the esports arena surfaces (Compete hub, tab bar).
 * Gunmetal frames with steel borders, gold accents and hazard stripes.
 */
export const tactical = {
  gunmetal: '#14151A',
  gunmetalLight: '#1E2027',
  gunmetalDeep: '#0C0D11',
  steel: '#3A3D45',
  steelLight: '#5B606B',
  rivet: '#8A8F99',
  goldEdge: '#C99A2E',
  goldBright: '#FFD66B',
  hazard: 'rgba(245, 158, 11, 0.55)',
  blueTeam: '#38BDF8',
  blueTeamGlow: 'rgba(56, 189, 248, 0.35)',
  redTeam: '#EF4444',
  redTeamGlow: 'rgba(239, 68, 68, 0.35)',
  live: '#EF4444',
} as const;

/** Neon violet glass of the Home lobby (owner reference, 2026-12-25). */
export const lobby = {
  edge: '#7C5CC4',
  neon: '#C084FC',
  glow: 'rgba(168, 85, 247, 0.32)',
  goldGlow: 'rgba(251, 191, 36, 0.3)',
  sky: '#0E0B22',
  glassTop: 'rgba(46, 36, 84, 0.86)',
  glassBottom: 'rgba(16, 13, 34, 0.9)',
  ink: '#1A1205',
} as const;

/** Glow colour per hero tier (S gold, A purple, B blue, C steel, unrated muted steel). */
export const tierGlow = {
  S: '#FBBF24',
  A: '#A855F7',
  B: '#38BDF8',
  C: '#5B606B',
  none: '#3A3D45',
} as const;

/** Accent per hero role — used by RoleBadge, cards and filters. */
export const roleColors: Record<HeroRole, string> = {
  tank: '#38BDF8',
  fighter: '#F97316',
  assassin: '#EF4444',
  mage: '#A855F7',
  marksman: '#FBBF24',
  support: '#10B981',
};

/**
 * Gradient stops from DESIGN_SPEC.md. Typed as tuples so they can be passed straight to
 * expo-linear-gradient's `colors` prop.
 */
type Stops = readonly [string, string, ...string[]];
export const gradients = {
  /** Full-screen background: deep violet top fading into obsidian. */
  screen: ['#16102B', '#09090F'] as Stops,
  /** Highlight / featured card. */
  highlight: ['#1E2027', '#0C0D11'] as Stops,
  /** Purple accent gradient — buttons and badges only, never large surfaces. */
  accent: ['#7C3AED', '#4C1D95'] as Stops,
  /** Active tab / primary button. */
  primary: ['#9333EA', '#7C3AED', '#5B21B6'] as Stops,
  /** Gold accents (price pills, tier S, milestones). */
  gold: ['#FBBF24', '#F59E0B', '#B45309'] as Stops,
  /** Subtle card sheen over #141222. */
  card: ['#1E2027', '#0C0D11'] as Stops,
  /** Fades any banner into the obsidian background. */
  fadeToBackground: ['rgba(9,9,15,0)', 'rgba(9,9,15,0.65)', '#09090F'] as Stops,
  /** Brushed gunmetal fill for tactical frames. */
  gunmetal: ['#1E2027', '#14151A', '#0C0D11'] as Stops,
  /** Forged gold for chamfered call-to-action buttons. */
  forgedGold: ['#FFD66B', '#F59E0B', '#B45309'] as Stops,
} as const;

/** Glow colours used for SVG rings and shadow halos. */
export const glow = {
  purple: '#9333EA',
  gold: '#FBBF24',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

/** Nearly square: the app's shape is the cut corner, so rounded boxes stay subtle. */
export const radius = {
  sm: 3,
  md: 4,
  lg: 5,
  xl: 6,
  pill: 999,
} as const;

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  display: 30,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  black: '900',
} as const;

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  glow: {
    shadowColor: colors.primary,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
} as const;

export const theme = { colors, gradients, glow, roleColors, spacing, radius, fontSize, fontWeight, shadow } as const;
export type Theme = typeof theme;

/** Navigation theme consumed by Expo Router / React Navigation. */
export const navigationTheme = {
  dark: true,
  colors: {
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.gold,
  },
  fonts: {
    regular: { fontFamily: 'System', fontWeight: '400' },
    medium: { fontFamily: 'System', fontWeight: '500' },
    bold: { fontFamily: 'System', fontWeight: '700' },
    heavy: { fontFamily: 'System', fontWeight: '900' },
  },
} as const;
