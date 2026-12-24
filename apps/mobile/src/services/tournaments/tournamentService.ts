import {
  parseStandings,
  type GroupStandingRow,
  mapTournamentError,
  matchEvidencePath,
  MAX_EVIDENCE_BYTES,
  type LocalizedText,
  type MatchStatus,
  type TournamentActionError,
  type TournamentDetail,
  type TournamentMatchItem,
  type TournamentParticipant,
  type TournamentStatus,
  type TournamentSummary,
  type UserTeamOption,
} from '@/domain/tournaments/rules';
import { parseRewards, parseSponsor } from '@/domain/tournaments/rewards';
import { parseHistory, type HistoryEvent } from '@/domain/tournaments/history';
import { getSupabaseClient } from '@/lib/supabase';
import { fetchPlayerNames } from '@/services/players/playerNames';

export const MATCH_EVIDENCE_BUCKET = 'match-evidence';

export class TournamentActionFailure extends Error {
  constructor(readonly code: TournamentActionError) {
    super(code);
    this.name = 'TournamentActionFailure';
  }
}

function asLocalized(raw: unknown, fallback = ''): LocalizedText {
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const ar = typeof obj.ar === 'string' ? obj.ar : fallback;
    const en = typeof obj.en === 'string' ? obj.en : ar || fallback;
    return { ar: ar || en, en: en || ar };
  }
  return { ar: fallback, en: fallback };
}

function asOptionalLocalized(raw: unknown): LocalizedText | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = asLocalized(raw);
  return parsed.ar || parsed.en ? parsed : null;
}

function toSummary(row: Record<string, unknown>, registeredCount: number): TournamentSummary {
  const bestOfRaw = Number(row.best_of ?? 1);
  const bestOf = (bestOfRaw === 3 || bestOfRaw === 5 || bestOfRaw === 7 ? bestOfRaw : 1) as 1 | 3 | 5 | 7;
  const teamSize = (Number(row.team_size) === 1 ? 1 : 5) as 1 | 5;
  return {
    id: String(row.id),
    slug: String(row.slug ?? ''),
    title: asLocalized(row.title, 'MOBA PRO Tournament'),
    description: asOptionalLocalized(row.description),
    rules: asOptionalLocalized(row.rules),
    prizePool: asOptionalLocalized(row.prize_pool),
    teamSize,
    maxParticipants: Number(row.max_participants ?? 16),
    registeredCount,
    bestOf,
    entryFeeEgp: Number(row.entry_fee_egp ?? 0),
    registrationOpensAt: String(row.registration_opens_at ?? ''),
    registrationClosesAt: String(row.registration_closes_at ?? ''),
    startsAt: String(row.starts_at ?? ''),
    status: String(row.status ?? 'registration') as TournamentStatus,
    winnerRegistrationId: row.winner_registration_id ? String(row.winner_registration_id) : null,
    format: row.format === 'groups_playoffs' ? 'groups_playoffs' : 'single_elimination',
    groupCount: Number(row.group_count ?? 2),
    advancePerGroup: Number(row.advance_per_group ?? 2),
    sponsor: parseSponsor(row),
    rewardsPaidAt: row.rewards_paid_at ? String(row.rewards_paid_at) : null,
  };
}

export async function fetchTournaments(): Promise<TournamentSummary[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const [tRes, rRes] = await Promise.all([
    supabase
      .from('tournaments')
      .select('id,slug,title,description,rules,prize_pool,team_size,max_participants,best_of,entry_fee_egp,registration_opens_at,registration_closes_at,starts_at,status,winner_registration_id,format,group_count,advance_per_group,sponsor_name,sponsor_logo_url,sponsor_url,rewards_paid_at')
      .is('deleted_at', null)
      .neq('status', 'draft')
      .order('starts_at', { ascending: false })
      .limit(40),
    supabase
      .from('tournament_registrations')
      .select('tournament_id')
      .in('status', ['pending_payment', 'registered']),
  ]);

  if (tRes.error) throw new TournamentActionFailure(mapTournamentError(tRes.error));

  const counts = new Map<string, number>();
  for (const r of (rRes.data ?? []) as { tournament_id: string }[]) {
    counts.set(r.tournament_id, (counts.get(r.tournament_id) ?? 0) + 1);
  }

  return ((tRes.data ?? []) as Record<string, unknown>[]).map((row) =>
    toSummary(row, counts.get(String(row.id)) ?? 0),
  );
}

export async function fetchTournamentDetail(
  tournamentId: string,
  userId: string | null,
): Promise<TournamentDetail | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [tRes, regRes, matchRes, rewardRes] = await Promise.all([
    supabase
      .from('tournaments')
      .select('id,slug,title,description,rules,prize_pool,team_size,max_participants,best_of,entry_fee_egp,registration_opens_at,registration_closes_at,starts_at,status,winner_registration_id,format,group_count,advance_per_group,sponsor_name,sponsor_logo_url,sponsor_url,rewards_paid_at')
      .eq('id', tournamentId)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('tournament_registrations')
      .select('id,user_id,team_id,status,seed,group_label,substitutes')
      .eq('tournament_id', tournamentId)
      .in('status', ['pending_payment', 'registered'])
      .order('seed', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true }),
    supabase
      .from('tournament_matches')
      .select('id,tournament_id,round,position,participant_a,participant_b,winner_id,score_a,score_b,status,is_bye,scheduled_at,reported_by_registration,evidence_path,stage,group_label')
      .eq('tournament_id', tournamentId)
      .order('round', { ascending: true })
      .order('position', { ascending: true }),
    supabase.from('tournament_rewards').select('place,coins,xp').eq('tournament_id', tournamentId),
  ]);

  if (tRes.error) throw new TournamentActionFailure(mapTournamentError(tRes.error));
  if (!tRes.data) return null;
  // An incomplete answer must not look like "nobody registered" or "no matches yet".
  if (regRes.error) throw new TournamentActionFailure(mapTournamentError(regRes.error));
  if (matchRes.error) throw new TournamentActionFailure(mapTournamentError(matchRes.error));
  if (rewardRes.error) throw new TournamentActionFailure(mapTournamentError(rewardRes.error));

  const regRows = (regRes.data ?? []) as {
    id: string;
    user_id: string;
    team_id: string | null;
    status: TournamentParticipant['status'];
    seed: number | null;
    group_label?: string | null;
    substitutes?: string[] | null;
  }[];

  const userIds = [...new Set(regRows.map((r) => r.user_id))];
  const teamIds = [...new Set(regRows.map((r) => r.team_id).filter((id): id is string => Boolean(id)))];

  const [names, teamsRes, myTeamsRes] = await Promise.all([
    fetchPlayerNames(userIds),
    teamIds.length
      ? supabase.from('teams').select('id,name,tag').in('id', teamIds)
      : Promise.resolve({ data: [] }),
    userId && Number((tRes.data as Record<string, unknown>).team_size) === 5
      ? supabase.from('teams').select('id,name,tag').eq('captain_id', userId).is('deleted_at', null)
      : Promise.resolve({ data: [] }),
  ]);

  const teamMap = new Map(
    ((teamsRes.data ?? []) as { id: string; name: string; tag: string }[]).map((t) => [
      t.id,
      `[${t.tag}] ${t.name}`,
    ]),
  );

  const participants: TournamentParticipant[] = regRows.map((r) => ({
    registrationId: r.id,
    userId: r.user_id,
    teamId: r.team_id,
    label: (r.team_id ? teamMap.get(r.team_id) : null) ?? names.get(r.user_id)?.displayName ?? 'Player',
    status: r.status,
    seed: r.seed,
    groupLabel: r.group_label ?? null,
    substitutesCount: Array.isArray(r.substitutes) ? r.substitutes.length : 0,
  }));

  const matches: TournamentMatchItem[] = ((matchRes.data ?? []) as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    tournamentId: String(m.tournament_id),
    round: Number(m.round ?? 1),
    position: Number(m.position ?? 0),
    participantA: m.participant_a ? String(m.participant_a) : null,
    participantB: m.participant_b ? String(m.participant_b) : null,
    winnerId: m.winner_id ? String(m.winner_id) : null,
    scoreA: m.score_a !== null && m.score_a !== undefined ? Number(m.score_a) : null,
    scoreB: m.score_b !== null && m.score_b !== undefined ? Number(m.score_b) : null,
    status: String(m.status ?? 'pending') as MatchStatus,
    isBye: Boolean(m.is_bye),
    scheduledAt: m.scheduled_at ? String(m.scheduled_at) : null,
    reportedByRegistration: m.reported_by_registration ? String(m.reported_by_registration) : null,
    evidencePath: m.evidence_path ? String(m.evidence_path) : null,
    stage: m.stage === 'group' ? 'group' : 'playoff',
    groupLabel: m.group_label ? String(m.group_label) : null,
  }));

  const myRegistration = userId ? participants.find((p) => p.userId === userId) ?? null : null;
  const myCaptainedTeams = ((myTeamsRes.data ?? []) as UserTeamOption[]);

  return {
    tournament: toSummary(tRes.data as Record<string, unknown>, participants.length),
    participants,
    matches,
    myRegistration,
    myCaptainedTeams,
    rewards: parseRewards(rewardRes.data),
  };
}

export async function registerForTournament(tournamentId: string, teamId: string | null = null): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');

  const { error } = await supabase.rpc('register_for_tournament', {
    p_tournament_id: tournamentId,
    p_team_id: teamId,
  });
  if (error) throw new TournamentActionFailure(mapTournamentError(error));
}

export async function withdrawTournamentRegistration(registrationId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');

  const { error } = await supabase.rpc('withdraw_registration', {
    p_registration_id: registrationId,
  });
  if (error) throw new TournamentActionFailure(mapTournamentError(error));
}

export interface EvidenceFile {
  uri: string;
  mimeType?: string | null;
}

async function uploadEvidence(userId: string, file: EvidenceFile): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');

  let body: ArrayBuffer;
  try {
    body = await (await fetch(file.uri)).arrayBuffer();
  } catch {
    throw new TournamentActionFailure('upload_failed');
  }
  if (body.byteLength > MAX_EVIDENCE_BYTES) {
    throw new TournamentActionFailure('upload_failed');
  }

  const path = matchEvidencePath(userId, file.mimeType);
  const { error } = await supabase.storage.from(MATCH_EVIDENCE_BUCKET).upload(path, body, {
    contentType: file.mimeType ?? 'image/jpeg',
    upsert: false,
  });
  if (error) throw new TournamentActionFailure('upload_failed');
  return path;
}

export async function reportMatchResult(input: {
  userId: string;
  matchId: string;
  winnerId: string;
  scoreA: number;
  scoreB: number;
  evidence: EvidenceFile;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');

  const evidencePath = await uploadEvidence(input.userId, input.evidence);
  const { error } = await supabase.rpc('report_match_result', {
    p_match_id: input.matchId,
    p_winner_id: input.winnerId,
    p_score_a: input.scoreA,
    p_score_b: input.scoreB,
    p_evidence_path: evidencePath,
  });
  if (error) throw new TournamentActionFailure(mapTournamentError(error));
}

export async function confirmMatchResult(matchId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');

  const { error } = await supabase.rpc('confirm_match_result', {
    p_match_id: matchId,
  });
  if (error) throw new TournamentActionFailure(mapTournamentError(error));
}

export async function disputeMatchResult(input: {
  userId: string;
  matchId: string;
  reason: string;
  evidence?: EvidenceFile | null;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');

  const evidencePath = input.evidence ? await uploadEvidence(input.userId, input.evidence) : null;
  const { error } = await supabase.rpc('dispute_match_result', {
    p_match_id: input.matchId,
    p_reason: input.reason.trim(),
    p_evidence_path: evidencePath,
  });
  if (error) throw new TournamentActionFailure(mapTournamentError(error));
}

export async function fetchGroupStandings(tournamentId: string): Promise<GroupStandingRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');
  const { data, error } = await supabase.rpc('get_group_standings', { p_tournament_id: tournamentId });
  if (error) throw new TournamentActionFailure(mapTournamentError(error));
  return parseStandings(data);
}

/** Newest first. Private details are included only for this match's captains, referees and admins. */
export async function fetchTournamentHistory(tournamentId: string, matchId: string | null = null, limit = 50): Promise<HistoryEvent[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');
  const { data, error } = await supabase.rpc('get_tournament_history', { p_tournament_id: tournamentId, p_match_id: matchId, p_limit: limit });
  if (error) throw new TournamentActionFailure(mapTournamentError(error));
  return parseHistory(data);
}

/** Short-lived link to a result or dispute screenshot (the bucket is private). */
export async function fetchEvidenceUrl(path: string): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TournamentActionFailure('offline');
  const { data, error } = await supabase.storage.from(MATCH_EVIDENCE_BUCKET).createSignedUrl(path, 600);
  if (error || !data?.signedUrl) throw new TournamentActionFailure(mapTournamentError(error));
  return data.signedUrl;
}
