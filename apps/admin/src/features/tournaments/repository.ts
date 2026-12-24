import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import type { TournamentEventRow } from './domain/history';
import type { Sponsor, TournamentReward } from './domain/rewards';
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
  format: 'single_elimination' | 'groups_playoffs';
  group_count: number;
  advance_per_group: number;
  sponsor_name: string | null;
  sponsor_logo_url: string | null;
  sponsor_url: string | null;
  rewards_paid_at: string | null;
  tournament_rewards: TournamentReward[];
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
  scheduled_at: string | null;
  needs_referee: boolean;
  forfeit: boolean;
  stage: 'group' | 'playoff';
  group_label: string | null;
}

export interface OpenDisputeRow {
  id: string;
  match_id: string;
  reason: string;
  evidence_path: string | null;
  created_at: string;
}

export interface RefereeRow {
  tournament_id: string;
  user_id: string;
  display_name: string;
  player_number: number | null;
}

export interface TournamentsDashboardData {
  tournaments: TournamentRow[];
  refereesByTournament: Map<string, RefereeRow[]>;
  registrationCounts: Map<string, number>;
  matches: ActionableMatchRow[];
  disputesByMatch: Map<string, OpenDisputeRow>;
  evidenceUrls: Map<string, string>;
  /** Newest first; null when the history could not be read (migration 035 not applied yet). */
  events: TournamentEventRow[] | null;
}

export async function loadTournamentsDashboard(db: SupabaseClient): Promise<Result<TournamentsDashboardData>> {
  const [tournamentsRes, regsRes, matchesRes, disputesRes, refereesRes, eventsRes] = await Promise.all([
    db
      .from('tournaments')
      .select('id,slug,title,description,prize_pool,team_size,max_participants,best_of,entry_fee_egp,registration_opens_at,registration_closes_at,starts_at,status,created_at,format,group_count,advance_per_group,sponsor_name,sponsor_logo_url,sponsor_url,rewards_paid_at,tournament_rewards(place,coins,xp)')
      .is('deleted_at', null)
      .order('starts_at', { ascending: false })
      .limit(50),
    db
      .from('tournament_registrations')
      .select('tournament_id')
      .in('status', ['pending_payment', 'registered']),
    db
      .from('tournament_matches')
      .select('id,tournament_id,round,position,participant_a,participant_b,score_a,score_b,status,evidence_path,reported_at,scheduled_at,needs_referee,forfeit,stage,group_label')
      .in('status', ['disputed', 'awaiting_confirmation', 'ready'])
      .order('needs_referee', { ascending: false })
      .order('status', { ascending: true })
      .limit(80),
    db
      .from('match_disputes')
      .select('id,match_id,reason,evidence_path,created_at')
      .eq('status', 'open'),
    db.from('tournament_referees').select('tournament_id,user_id'),
    db
      .from('tournament_events')
      .select('id,tournament_id,match_id,registration_id,kind,actor_id,actor_role,data,backfilled,created_at')
      .order('id', { ascending: false })
      .limit(60),
  ]);

  if (tournamentsRes.error) return fail(mapDbError(tournamentsRes.error) ?? 'unknown');

  const tournaments = (tournamentsRes.data ?? []) as TournamentRow[];
  const matches = (matchesRes.data ?? []) as ActionableMatchRow[];
  const disputes = (disputesRes.data ?? []) as OpenDisputeRow[];

  const registrationCounts = new Map<string, number>();
  for (const r of (regsRes.data ?? []) as { tournament_id: string }[]) {
    registrationCounts.set(r.tournament_id, (registrationCounts.get(r.tournament_id) ?? 0) + 1);
  }

  const refRows = (refereesRes.data ?? []) as { tournament_id: string; user_id: string }[];
  const refereesByTournament = new Map<string, RefereeRow[]>();
  if (refRows.length) {
    const { data: profs } = await db
      .from('profiles')
      .select('id,display_name,player_number')
      .in('id', [...new Set(refRows.map((r) => r.user_id))]);
    const byId = new Map(((profs ?? []) as { id: string; display_name: string | null; player_number: number | null }[]).map((p) => [p.id, p]));
    for (const r of refRows) {
      const p = byId.get(r.user_id);
      const list = refereesByTournament.get(r.tournament_id) ?? [];
      list.push({ ...r, display_name: p?.display_name ?? r.user_id.slice(0, 8), player_number: p?.player_number ?? null });
      refereesByTournament.set(r.tournament_id, list);
    }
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
    refereesByTournament,
    registrationCounts,
    matches,
    disputesByMatch,
    evidenceUrls,
    events: eventsRes.error ? null : ((eventsRes.data ?? []) as TournamentEventRow[]),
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
    format: input.format ?? 'single_elimination',
    group_count: input.groupCount ?? 2,
    advance_per_group: input.advancePerGroup ?? 2,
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
export async function addReferee(db: SupabaseClient, tournamentId: string, playerNumber: number, adminId: string): Promise<Result<void>> {
  const { data: prof, error: pErr } = await db.from('profiles').select('id').eq('player_number', playerNumber).maybeSingle();
  if (pErr) return fail(mapDbError(pErr) ?? 'unknown');
  if (!prof) return fail('not_found');
  const { error } = await db
    .from('tournament_referees')
    .upsert({ tournament_id: tournamentId, user_id: (prof as { id: string }).id, assigned_by: adminId }, { onConflict: 'tournament_id,user_id', ignoreDuplicates: true });
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok(undefined);
}

export async function removeReferee(db: SupabaseClient, tournamentId: string, userId: string): Promise<Result<void>> {
  const { error } = await db.from('tournament_referees').delete().eq('tournament_id', tournamentId).eq('user_id', userId);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok(undefined);
}

export async function setSponsor(db: SupabaseClient, id: string, s: Sponsor): Promise<Result<void>> {
  const { error } = await db.from('tournaments').update({ sponsor_name: s.name, sponsor_logo_url: s.logoUrl, sponsor_url: s.url }).eq('id', id);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export interface PaidReward extends TournamentReward {
  user_id: string;
}

export async function payRewards(db: SupabaseClient, id: string): Promise<{ ok: true; data: PaidReward[] } | { ok: false; error: string }> {
  const { data, error } = await db.rpc('pay_tournament_rewards', { p_tournament_id: id });
  if (!error) return { ok: true, data: (data ?? []) as PaidReward[] };
  const reasons: [RegExp, string][] = [
    [/already paid/, 'already_paid'],
    [/not finished/, 'not_finished'],
    [/dispute/, 'dispute_open'],
    [/no rewards/, 'no_rewards'],
    [/nobody/, 'nobody_to_pay'],
  ];
  return { ok: false, error: reasons.find(([re]) => re.test(error.message))?.[1] ?? mapDbError(error) ?? 'unknown' };
}

export async function rpcVoid(db: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<Result<void>> {
  const { error } = await db.rpc(fn, args);
  if (error) return fail(mapDbError(error) ?? (error.message.includes('still open') ? 'conflict' : 'invalid'));
  return ok(undefined);
}

/** Registration id → display label (team name or player name) for the referee queue. */
export async function participantLabels(db: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!ids.length) return out;
  const { data } = await db.from('tournament_registrations').select('id,user_id,team_id').in('id', ids);
  const rows = (data ?? []) as { id: string; user_id: string; team_id: string | null }[];
  const [teams, profs] = await Promise.all([
    db.from('teams').select('id,name,tag').in('id', rows.map((r) => r.team_id).filter((x): x is string => Boolean(x))),
    db.from('profiles').select('id,display_name').in('id', rows.map((r) => r.user_id)),
  ]);
  const tm = new Map(((teams.data ?? []) as { id: string; name: string; tag: string }[]).map((t) => [t.id, `[${t.tag}] ${t.name}`]));
  const pm = new Map(((profs.data ?? []) as { id: string; display_name: string | null }[]).map((p) => [p.id, p.display_name ?? 'Player']));
  for (const r of rows) out.set(r.id, (r.team_id ? tm.get(r.team_id) : null) ?? pm.get(r.user_id) ?? r.id.slice(0, 8));
  return out;
}
