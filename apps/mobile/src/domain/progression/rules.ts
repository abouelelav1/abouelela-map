/** Player identity & progression (migration 018). Pure helpers: no React / Supabase imports. */

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface PlayerCard {
  playerNumber: number;
  displayName: string;
  countryCode: string;
  level: number;
  xp: number;
  achievements: number;
  tournamentsPlayed: number;
  tournamentsWon: number;
  followers: number;
  following: number;
  currentStreak: number;
  memberSince: string;
}

export interface LeaderboardEntry {
  rank: number;
  playerNumber: number;
  displayName: string;
  countryCode: string;
  level: number;
  xp: number;
}

export type AchievementCategory = 'general' | 'tournament' | 'community' | 'draft' | 'knowledge' | 'season';

export interface Achievement {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText | null;
  category: AchievementCategory;
  coinsReward: number;
  xpReward: number;
  sortOrder: number;
  earnedAt: string | null;
}

export interface Streak {
  currentStreak: number;
  longestStreak: number;
  lastCheckIn: string | null;
}

/** "#10001" — the public MOBA PRO ID players share. */
export const formatPlayerNumber = (n: number) => `#${Math.trunc(n)}`;

/** Accepts "#10001", "10001" or Arabic-Indic digits; null when it is not a player number. */
export function parsePlayerNumber(raw: string): number | null {
  const digits = raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[#\s]/g, '');
  if (!/^\d{5,12}$/.test(digits)) return null;
  return Number(digits);
}

/** Same rule as public.player_level(): 500 XP per level, capped at 100. */
export const levelFromXp = (xp: number) => Math.min(100, Math.floor(Math.max(0, xp) / 500) + 1);

/** Earned first (newest first), then locked by sort order. */
export function sortAchievements(list: readonly Achievement[]): Achievement[] {
  return [...list].sort((a, b) => {
    if (Boolean(a.earnedAt) !== Boolean(b.earnedAt)) return a.earnedAt ? -1 : 1;
    if (a.earnedAt && b.earnedAt) return Date.parse(b.earnedAt) - Date.parse(a.earnedAt);
    return a.sortOrder - b.sortOrder;
  });
}

export function achievementProgress(list: readonly Achievement[]): { earned: number; total: number; ratio: number } {
  const earned = list.filter((a) => a.earnedAt).length;
  return { earned, total: list.length, ratio: list.length ? earned / list.length : 0 };
}

/** Where the signed-in player sits in a leaderboard page (null = outside it). */
export const myRank = (board: readonly LeaderboardEntry[], playerNumber: number | null) =>
  playerNumber === null ? null : board.find((e) => e.playerNumber === playerNumber)?.rank ?? null;
