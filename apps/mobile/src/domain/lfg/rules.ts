import type { HeroRole } from '@abouelela/shared';

export type LfgKind = 'player_looking_for_team' | 'team_looking_for_player';
export type LfgLanguage = 'ar' | 'en';

export const LFG_ROLES: readonly HeroRole[] = [
  'tank',
  'fighter',
  'assassin',
  'mage',
  'marksman',
  'support',
] as const;

export const LFG_RANKS = [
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

export type LfgRank = (typeof LFG_RANKS)[number];

export const LFG_RANK_LABELS: Record<LfgRank, { ar: string; en: string }> = {
  warrior: { ar: 'واريور', en: 'Warrior' },
  elite: { ar: 'إيليت', en: 'Elite' },
  master: { ar: 'ماستر', en: 'Master' },
  grandmaster: { ar: 'جراند ماستر', en: 'Grandmaster' },
  epic: { ar: 'إيبك', en: 'Epic' },
  legend: { ar: 'ليجند', en: 'Legend' },
  mythic: { ar: 'ميثيك', en: 'Mythic' },
  mythical_honor: { ar: 'ميثيكال هونر', en: 'Mythical Honor' },
  mythical_glory: { ar: 'ميثيكال جلوري', en: 'Mythical Glory' },
  mythical_immortal: { ar: 'ميثيكال إمورتال', en: 'Mythical Immortal' },
};

export const LFG_ROLE_LABELS: Record<HeroRole, { ar: string; en: string }> = {
  tank: { ar: 'تانك', en: 'Tank' },
  fighter: { ar: 'فايتر', en: 'Fighter' },
  assassin: { ar: 'أساسن', en: 'Assassin' },
  mage: { ar: 'ميج', en: 'Mage' },
  marksman: { ar: 'ماركسمان', en: 'Marksman' },
  support: { ar: 'سبورت', en: 'Support' },
};

export const LFG_LIMITS = {
  minRoles: 1,
  maxRoles: 5,
  maxMinMatches: 200000,
  maxNoteLength: 280,
} as const;

export interface LfgPostItem {
  id: string;
  userId: string;
  authorName: string;
  /** Opens the author's card; null when the card is private. */
  authorNumber: number | null;
  kind: LfgKind;
  teamId: string | null;
  teamName: string | null;
  teamTag: string | null;
  roles: HeroRole[];
  rank: LfgRank;
  serverId: string;
  totalMatches: number;
  minTotalMatches: number;
  languages: LfgLanguage[];
  note: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface CreateLfgInput {
  kind: LfgKind;
  teamId: string | null;
  roles: HeroRole[];
  rank: LfgRank;
  minTotalMatches: number;
  languages: LfgLanguage[];
  note: string;
}

export type LfgFormError =
  | 'team_required'
  | 'bad_roles'
  | 'bad_rank'
  | 'bad_min_matches'
  | 'bad_languages'
  | 'bad_note';

export type LfgActionError =
  | 'posting_muted'
  | 'posting_limit'
  | 'offline'
  | 'signed_out'
  | 'verification_required'
  | 'captain_only'
  | 'post_limit_reached'
  | 'unknown';

export function rankIndex(rank: LfgRank): number {
  return LFG_RANKS.indexOf(rank);
}

export function validateCreateLfgInput(
  input: CreateLfgInput,
): { ok: true; value: Omit<CreateLfgInput, 'note'> & { note: string | null } } | { ok: false; error: LfgFormError } {
  const teamId = input.kind === 'team_looking_for_player' ? input.teamId : null;
  if (input.kind === 'team_looking_for_player' && !teamId) {
    return { ok: false, error: 'team_required' };
  }

  const uniqueRoles = [...new Set(input.roles)].filter((r): r is HeroRole =>
    (LFG_ROLES as readonly string[]).includes(r),
  );
  if (uniqueRoles.length < LFG_LIMITS.minRoles || uniqueRoles.length > LFG_LIMITS.maxRoles) {
    return { ok: false, error: 'bad_roles' };
  }

  if (!(LFG_RANKS as readonly string[]).includes(input.rank)) {
    return { ok: false, error: 'bad_rank' };
  }

  if (
    !Number.isInteger(input.minTotalMatches) ||
    input.minTotalMatches < 0 ||
    input.minTotalMatches > LFG_LIMITS.maxMinMatches
  ) {
    return { ok: false, error: 'bad_min_matches' };
  }

  const langs = [...new Set(input.languages)].filter((l): l is LfgLanguage => l === 'ar' || l === 'en');
  if (langs.length < 1) {
    return { ok: false, error: 'bad_languages' };
  }

  const trimmedNote = input.note.trim();
  if (trimmedNote.length > LFG_LIMITS.maxNoteLength) {
    return { ok: false, error: 'bad_note' };
  }

  return {
    ok: true,
    value: {
      kind: input.kind,
      teamId,
      roles: uniqueRoles,
      rank: input.rank,
      minTotalMatches: input.minTotalMatches,
      languages: langs,
      note: trimmedNote || null,
    },
  };
}

export interface LfgFilterOptions {
  kind: 'all' | LfgKind;
  role: 'all' | HeroRole;
  minRank: 'all' | LfgRank;
}

export function filterLfgPosts(posts: readonly LfgPostItem[], filters: LfgFilterOptions): LfgPostItem[] {
  const minRankIdx = filters.minRank === 'all' ? -1 : rankIndex(filters.minRank);
  return posts.filter((post) => {
    if (filters.kind !== 'all' && post.kind !== filters.kind) return false;
    if (filters.role !== 'all' && !post.roles.includes(filters.role)) return false;
    if (minRankIdx >= 0 && rankIndex(post.rank) < minRankIdx) return false;
    return true;
  });
}

export function mapLfgError(error: { message?: string | null } | null | undefined): LfgActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('posting muted')) return 'posting_muted';
  if (msg.includes('daily posting limit')) return 'posting_limit';
  if (msg.includes('active seasonal verification required')) return 'verification_required';
  if (msg.includes('only the team captain')) return 'captain_only';
  if (msg.includes('active lfg post limit')) return 'post_limit_reached';
  return 'unknown';
}
