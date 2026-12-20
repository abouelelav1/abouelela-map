export const TOURNAMENT_STATUSES = ['draft', 'registration', 'in_progress', 'completed', 'cancelled'] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const MATCH_STATUSES = ['pending', 'ready', 'awaiting_confirmation', 'disputed', 'completed'] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const TEAM_SIZES = [1, 5] as const;
export type TournamentTeamSize = (typeof TEAM_SIZES)[number];

export const BEST_OF_OPTIONS = [1, 3, 5, 7] as const;
export type TournamentBestOf = (typeof BEST_OF_OPTIONS)[number];

export interface TournamentInput {
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  prizePoolAr?: string;
  prizePoolEn?: string;
  teamSize: number;
  maxParticipants: number;
  bestOf: number;
  entryFeeEgp: number;
  registrationOpensAt: string;
  registrationClosesAt: string;
  startsAt: string;
  format?: 'single_elimination' | 'groups_playoffs';
  groupCount?: number;
  advancePerGroup?: number;
}

export function validateTournamentInput(input: TournamentInput):
  | { ok: true; data: TournamentInput }
  | { ok: false; error: string } {
  const slug = input.slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 64) {
    return { ok: false, error: 'bad_slug' };
  }
  if (input.titleAr.trim().length < 3 || input.titleEn.trim().length < 3) {
    return { ok: false, error: 'bad_title' };
  }
  if (!(TEAM_SIZES as readonly number[]).includes(input.teamSize)) {
    return { ok: false, error: 'bad_team_size' };
  }
  if (!Number.isInteger(input.maxParticipants) || input.maxParticipants < 2 || input.maxParticipants > 256) {
    return { ok: false, error: 'bad_max_participants' };
  }
  if (!(BEST_OF_OPTIONS as readonly number[]).includes(input.bestOf)) {
    return { ok: false, error: 'bad_best_of' };
  }
  if (!Number.isFinite(input.entryFeeEgp) || input.entryFeeEgp < 0) {
    return { ok: false, error: 'bad_entry_fee' };
  }
  if (input.format === 'groups_playoffs') {
    const g = input.groupCount ?? 2;
    const a = input.advancePerGroup ?? 2;
    if (!Number.isInteger(g) || g < 1 || g > 8 || !Number.isInteger(a) || a < 1 || a > 4) return { ok: false, error: 'bad_groups' };
    if (input.maxParticipants < g * 2) return { ok: false, error: 'bad_groups' };
  }

  const opens = Date.parse(input.registrationOpensAt);
  const closes = Date.parse(input.registrationClosesAt);
  const starts = Date.parse(input.startsAt);
  if (Number.isNaN(opens) || Number.isNaN(closes) || Number.isNaN(starts)) {
    return { ok: false, error: 'bad_dates' };
  }
  // Matches DB constraint: registration_opens_at < registration_closes_at <= starts_at
  if (!(opens < closes && closes <= starts)) {
    return { ok: false, error: 'invalid_date_order' };
  }

  return {
    ok: true,
    data: {
      ...input,
      slug,
      titleAr: input.titleAr.trim(),
      titleEn: input.titleEn.trim(),
    },
  };
}

export function validateBestOfScore(
  bestOf: number,
  winnerSide: 'a' | 'b',
  scoreA: number,
  scoreB: number,
): boolean {
  if (!(BEST_OF_OPTIONS as readonly number[]).includes(bestOf)) return false;
  if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB)) return false;
  const requiredWins = (bestOf + 1) / 2;
  if (winnerSide === 'a') {
    return scoreA === requiredWins && scoreB >= 0 && scoreB <= requiredWins - 1;
  }
  return scoreB === requiredWins && scoreA >= 0 && scoreA <= requiredWins - 1;
}

export function canTransitionTournamentStatus(from: TournamentStatus, to: TournamentStatus): boolean {
  if (from === to) return true;
  const allowed: Record<TournamentStatus, readonly TournamentStatus[]> = {
    draft: ['registration', 'cancelled'],
    registration: ['in_progress', 'cancelled'],
    in_progress: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
  };
  return allowed[from].includes(to);
}