import type { HeroRole } from '@abouelela/shared';

/** Full player profile extras (migration 026). The in-game rank is self-reported and labelled so. */
export const IN_GAME_RANKS = [
  'warrior',
  'elite',
  'master',
  'grandmaster',
  'epic',
  'legend',
  'mythic',
  'mythical_honor',
  'mythical_glory',
  'mythical_immortal',
] as const;
export type InGameRank = (typeof IN_GAME_RANKS)[number];

/** Ranks that have badge artwork (owner-supplied, one distinct image per rank). Elite has none yet. */
export const RANKS_WITH_BADGE = [
  'warrior',
  'master',
  'grandmaster',
  'epic',
  'legend',
  'mythic',
  'mythical_honor',
  'mythical_glory',
  'mythical_immortal',
] as const satisfies readonly InGameRank[];
export type RankBadgeKey = (typeof RANKS_WITH_BADGE)[number];

export function rankBadgeKey(rank: InGameRank | null): RankBadgeKey | null {
  return rank && (RANKS_WITH_BADGE as readonly string[]).includes(rank) ? (rank as RankBadgeKey) : null;
}

export const PROFILE_LANGUAGES = ['ar', 'en', 'fr', 'tr'] as const;
export type ProfileLanguage = (typeof PROFILE_LANGUAGES)[number];

export const PLAY_TIMES = ['morning', 'afternoon', 'evening', 'late_night'] as const;
export type PlayTime = (typeof PLAY_TIMES)[number];

export const BIO_MAX = 160;
export const SHOWCASE_MAX = 3;

/** MLBB rank names stay in English (players use them that way in Arabic too). */
export const RANK_LABELS: Record<InGameRank, string> = {
  warrior: 'Warrior',
  elite: 'Elite',
  master: 'Master',
  grandmaster: 'Grandmaster',
  epic: 'Epic',
  legend: 'Legend',
  mythic: 'Mythic',
  mythical_honor: 'Mythical Honor',
  mythical_glory: 'Mythical Glory',
  mythical_immortal: 'Mythical Immortal',
};

export const LANGUAGE_LABELS: Record<ProfileLanguage, { ar: string; en: string }> = {
  ar: { ar: 'عربي', en: 'Arabic' },
  en: { ar: 'إنجليزي', en: 'English' },
  fr: { ar: 'فرنساوي', en: 'French' },
  tr: { ar: 'تركي', en: 'Turkish' },
};

export const PLAY_TIME_LABELS: Record<PlayTime, { ar: string; en: string }> = {
  morning: { ar: 'الصبح', en: 'Morning' },
  afternoon: { ar: 'الضهر', en: 'Afternoon' },
  evening: { ar: 'بالليل', en: 'Evening' },
  late_night: { ar: 'آخر الليل', en: 'Late night' },
};

export interface ProfileDetails {
  bio: string;
  inGameRank: InGameRank | null;
  languages: ProfileLanguage[];
  playTimes: PlayTime[];
  showcasedAchievementIds: string[];
}

export type ActivityType = 'achievement' | 'tournament_joined' | 'tournament_won';
export interface ActivityEvent {
  type: ActivityType;
  at: string;
  title: { ar: string; en: string };
  tournamentId: string | null;
}

export interface PlayerProfileExtras {
  bio: string | null;
  avatarPath: string | null;
  inGameRank: InGameRank | null;
  roles: HeroRole[];
  mainHeroes: string[];
  languages: ProfileLanguage[];
  playTimes: PlayTime[];
  gameVerified: boolean;
  showcase: { slug: string; title: { ar: string; en: string }; category: string; iconUrl: string | null }[];
  /** null when the owner hides their activity. */
  activity: ActivityEvent[] | null;
}

const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null => ((list as readonly unknown[]).includes(v) ? (v as T) : null);
const loc = (v: unknown) => {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const ar = typeof o.ar === 'string' ? o.ar : '';
  const en = typeof o.en === 'string' ? o.en : '';
  return { ar: ar || en, en: en || ar };
};

export function parseProfileDetails(row: Record<string, unknown> | null | undefined): ProfileDetails {
  return {
    bio: typeof row?.bio === 'string' ? row.bio : '',
    inGameRank: oneOf(IN_GAME_RANKS, row?.in_game_rank),
    languages: strs(row?.languages).filter((l): l is ProfileLanguage => oneOf(PROFILE_LANGUAGES, l) !== null),
    playTimes: strs(row?.play_times).filter((t): t is PlayTime => oneOf(PLAY_TIMES, t) !== null),
    showcasedAchievementIds: strs(row?.showcased_achievement_ids).slice(0, SHOWCASE_MAX),
  };
}

export function detailsRow(d: ProfileDetails) {
  const bio = d.bio.trim();
  return {
    bio: bio ? bio : null,
    in_game_rank: d.inGameRank,
    languages: d.languages,
    play_times: d.playTimes,
    showcased_achievement_ids: d.showcasedAchievementIds.slice(0, SHOWCASE_MAX),
  };
}

export function validateDetails(d: ProfileDetails): 'bio_long' | 'showcase_full' | null {
  if (d.bio.trim().length > BIO_MAX) return 'bio_long';
  if (d.showcasedAchievementIds.length > SHOWCASE_MAX) return 'showcase_full';
  return null;
}

/** Adds or removes a value; adding beyond `max` is ignored. */
export function toggleIn<T>(list: readonly T[], value: T, max: number): T[] {
  if (list.includes(value)) return list.filter((v) => v !== value);
  return list.length >= max ? [...list] : [...list, value];
}

export function parsePlayerProfile(raw: unknown): PlayerProfileExtras | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const activity = Array.isArray(o.activity)
    ? (o.activity as Record<string, unknown>[])
        .map((e) => ({
          type: oneOf(['achievement', 'tournament_joined', 'tournament_won'] as const, e?.type),
          at: typeof e?.at === 'string' ? e.at : '',
          title: loc(e?.title),
          tournamentId: typeof e?.tournament_id === 'string' ? e.tournament_id : null,
        }))
        .filter((e): e is ActivityEvent => e.type !== null && e.at !== '')
    : null;
  return {
    bio: typeof o.bio === 'string' && o.bio.trim() ? o.bio : null,
    avatarPath: typeof o.avatar_path === 'string' && o.avatar_path ? o.avatar_path : null,
    inGameRank: oneOf(IN_GAME_RANKS, o.in_game_rank),
    roles: strs(o.roles) as HeroRole[],
    mainHeroes: strs(o.main_heroes),
    languages: strs(o.languages).filter((l): l is ProfileLanguage => oneOf(PROFILE_LANGUAGES, l) !== null),
    playTimes: strs(o.play_times).filter((t): t is PlayTime => oneOf(PLAY_TIMES, t) !== null),
    gameVerified: o.game_verified === true,
    showcase: Array.isArray(o.showcase)
      ? (o.showcase as Record<string, unknown>[]).map((s) => ({
          slug: typeof s?.slug === 'string' ? s.slug : '',
          title: loc(s?.title),
          category: typeof s?.category === 'string' ? s.category : 'general',
          iconUrl: typeof s?.icon_url === 'string' ? s.icon_url : null,
        }))
      : [],
    activity,
  };
}
