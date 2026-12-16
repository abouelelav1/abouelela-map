import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import type { TournamentInput, TournamentStatus } from './domain/tournaments';

export const MATCH_EVIDENCE_BUCKET = 'match-evidence';

export interface TournamentRow {
  id: string;
  slug: string;
  title: Localized;
  description: Localized | null;
  prize_pool: Localized | null;
  team_size: number;
  max_participants: number;
  best_of: number;
  entry_fee_egp: number;
  registration_opens_at: string;
  registration_closes_at: string;
  starts_at: string;
  status: TournamentStatus;
  created_at: string;
}

export interface ActionableMatchRow {
  id: string;
  tournament_id: string;
  round: number;
  position: number;
  participant_a: string | null;
  participant_b: string | null;
  score_a: number | null;
  score_b: number | null;
  status: 'ready' | 'awaiting_confirmation' | 'disputed';
  evidence_path: string | null;
  reported_at: string | null;
}

export interface OpenDisputeRow {
  id: string;
  match_id: string;
  reason: string;
  evidence_path: string | null;
  created_at: string;
}

export interface TournamentsDashboardData {
  tournaments: TournamentRow[];
  registrationCounts: Map<string, number>;
  matches: ActionableMatchRow[];
  disputesByMatch: Map<string, OpenDisputeRow>;
  evidenceUrls: Map<string, string>;
}

export async function loadTournamentsDashboard(db: SupabaseClient): Promise<Result<TournamentsDashboardData>> {
  const [tournamentsRes, regsRes, matchesRes, disputesRes] = await Promise.all([
    db
      .from('tournaments')
      .select('id,slug,title,description,prize_pool,team_size,max_participants,best_of,entry_fee_egp,registration_opens_at,registration_closes_at,starts_at,status,created_at')
      .is('deleted_at', null)
      .order('starts_at', { ascending: false })
      .limit(50),
    db
      .from('tournament_registrations')
      .select('tournament_id')
      .in('status', ['pending_payment', 'registered']),
    db
      .from('tournament_matches')
      .select('id,tournament_id,round,position,participant_a,participant_b,score_a,score_b,status,evidence_path,reported_at')
      .in('status', ['disputed', 'awaiting_confirmation', 'ready'])
      .order('status', { ascending: true })
      .limit(40),
    db
      .from('match_disputes')
      .select('id,match_id,reason,evidence_path,created_at')
      .eq('status', 'open'),
  ]);

  if (tournamentsRes.error) return fail(mapDbError(tournamentsRes.error) ?? 'unknown');

  const tournaments = (tournamentsRes.data ?? []) as TournamentRow[];
  const matches = (matchesRes.data ?? []) as ActionableMatchRow[];
  const disputes = (disputesRes.data ?? []) as OpenDisputeRow[];

  const registrationCounts = new Map<string, number>();
  for (const r of (regsRes.data ?? []) as { tournament_id: string }[]) {
    registrationCounts.set(r.tournament_id, (registrationCounts.get(r.tournament_id) ?? 0) + 1);
  }

  const disputesByMatch = new Map<string, OpenDisputeRow>();
  for (const d of disputes) disputesByMatch.set(d.match_id, d);

  const paths = [
    ...new Set([
      ...matches.map((m) => m.evidence_path).filter((p): p is string => Boolean(p)),
      ...disputes.map((d) => d.evidence_path).filter((p): p is string => Boolean(p)),
    ]),
  ];

  const evidenceUrls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await db.storage.from(MATCH_EVIDENCE_BUCKET).createSignedUrls(paths, 600);
    for (const s of signed ?? []) {
      if (s.signedUrl && s.path) evidenceUrls.set(s.path, s.signedUrl);
    }
  }

  return ok({
    tournaments,
    registrationCounts,
    matches,
    disputesByMatch,
    evidenceUrls,
  });
}

export async function createTournament(db: SupabaseClient, input: TournamentInput, adminId: string): Promise<Result<void>> {
  const { error } = await db.from('tournaments').insert({
    slug: input.slug,
    title: { ar: input.titleAr, en: input.titleEn },
    description:
      input.descriptionAr?.trim() || input.descriptionEn?.trim()
        ? { ar: input.descriptionAr?.trim() || input.titleAr, en: input.descriptionEn?.trim() || input.titleEn }
        : null,
    prize_pool:
      input.prizePoolAr?.trim() || input.prizePoolEn?.trim()
        ? { ar: input.prizePoolAr?.trim() || '', en: input.prizePoolEn?.trim() || '' }
        : null,
    team_size: input.teamSize,
    max_participants: input.maxParticipants,
    best_of: input.bestOf,
    entry_fee_egp: input.entryFeeEgp,
    registration_opens_at: new Date(input.registrationOpensAt).toISOString(),
    registration_closes_at: new Date(input.registrationClosesAt).toISOString(),
    starts_at: new Date(input.startsAt).toISOString(),
    status: 'registration',
    created_by: adminId,
  });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function setTournamentStatus(db: SupabaseClient, id: string, status: TournamentStatus): Promise<Result<void>> {
  const { error } = await db.from('tournaments').update({ status }).eq('id', id);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function generateBracketRpc(db: SupabaseClient, tournamentId: string): Promise<Result<number>> {
  const { data, error } = await db.rpc('generate_tournament_bracket', { p_tournament_id: tournamentId });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(Number(data ?? 0));
}

export async function resolveMatchRpc(
  db: SupabaseClient,
  matchId: string,
  winnerId: string,
  scoreA: number,
  scoreB: number,
  note: string | null,
): Promise<Result<void>> {
  const { error } = await db.rpc('admin_resolve_match', {
    p_match_id: matchId,
    p_winner_id: winnerId,
    p_score_a: scoreA,
    p_score_b: scoreB,
    p_note: note,
  });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function finalizeStaleReportsRpc(db: SupabaseClient, hours = 24): Promise<Result<number>> {
  const { data, error } = await db.rpc('finalize_stale_match_reports', { p_hours: hours });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(Number(data ?? 0));
}