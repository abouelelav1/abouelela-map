import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const mobile = join(root, 'apps', 'mobile');

function writeFile(relPath, content) {
  const full = join(mobile, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  console.log(`[ok] apps/mobile/${relPath}`);
}

// ---------------------------------------------------------------------------
// 1. Domain rules (pure TS — shared by UI and unit tests)
// ---------------------------------------------------------------------------
writeFile(
  'src/domain/tournaments/rules.ts',
  `export type TournamentStatus = 'draft' | 'registration' | 'in_progress' | 'completed' | 'cancelled';
export type MatchStatus = 'pending' | 'ready' | 'awaiting_confirmation' | 'disputed' | 'completed';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface TournamentSummary {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText | null;
  rules: LocalizedText | null;
  prizePool: LocalizedText | null;
  teamSize: 1 | 5;
  maxParticipants: number;
  registeredCount: number;
  bestOf: 1 | 3 | 5 | 7;
  entryFeeEgp: number;
  registrationOpensAt: string;
  registrationClosesAt: string;
  startsAt: string;
  status: TournamentStatus;
  winnerRegistrationId: string | null;
}

export interface TournamentParticipant {
  registrationId: string;
  userId: string;
  teamId: string | null;
  label: string;
  status: 'pending_payment' | 'registered' | 'withdrawn' | 'disqualified';
  seed: number | null;
}

export interface TournamentMatchItem {
  id: string;
  tournamentId: string;
  round: number;
  position: number;
  participantA: string | null;
  participantB: string | null;
  winnerId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  status: MatchStatus;
  isBye: boolean;
  scheduledAt: string | null;
  reportedByRegistration: string | null;
  evidencePath: string | null;
}

export interface UserTeamOption {
  id: string;
  name: string;
  tag: string;
}

export interface TournamentDetail {
  tournament: TournamentSummary;
  participants: TournamentParticipant[];
  matches: TournamentMatchItem[];
  myRegistration: TournamentParticipant | null;
  myCaptainedTeams: UserTeamOption[];
}

export type TournamentActionError =
  | 'offline'
  | 'signed_out'
  | 'verification_required'
  | 'registration_closed'
  | 'tournament_full'
  | 'already_registered'
  | 'team_incomplete'
  | 'roster_unverified'
  | 'upload_failed'
  | 'invalid_score'
  | 'not_allowed'
  | 'unknown';

export const BEST_OF_OPTIONS = [1, 3, 5, 7] as const;
export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const MIN_DISPUTE_REASON = 10;
export const MAX_DISPUTE_REASON = 500;

export function requiredWinsForBestOf(bestOf: number): number {
  return Math.floor((bestOf + 1) / 2);
}

export function validateBestOfScore(
  bestOf: number,
  winnerSide: 'a' | 'b',
  scoreA: number,
  scoreB: number,
): boolean {
  if (!(BEST_OF_OPTIONS as readonly number[]).includes(bestOf)) return false;
  if (!Number.isInteger(scoreA) || !Number.isInteger(scoreB)) return false;
  const wins = requiredWinsForBestOf(bestOf);
  if (winnerSide === 'a') {
    return scoreA === wins && scoreB >= 0 && scoreB <= wins - 1;
  }
  return scoreB === wins && scoreA >= 0 && scoreA <= wins - 1;
}

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Strictly matches migration 010 regex: ^<uid>/[A-Za-z0-9._-]+$ */
export function matchEvidencePath(
  userId: string,
  mimeType: string | null | undefined,
  now = new Date(),
  nonce = Math.random().toString(36).slice(2, 10),
): string {
  const ext = MIME_EXT[(mimeType ?? '').toLowerCase()] ?? 'jpg';
  const stamp = now.toISOString().replace(/[-:.]/g, '').slice(0, 15) + 'Z';
  const cleanNonce = nonce.replace(/[^A-Za-z0-9]/g, '') || 'shot';
  return \`\${userId}/\${stamp}-\${cleanNonce}.\${ext}\`;
}

export function mapTournamentError(error: { message?: string | null } | null | undefined): TournamentActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('roster player(s) need an active seasonal verification')) return 'roster_unverified';
  if (msg.includes('active seasonal verification required')) return 'verification_required';
  if (msg.includes('registration is closed')) return 'registration_closed';
  if (msg.includes('tournament is full')) return 'tournament_full';
  if (msg.includes('already registered')) return 'already_registered';
  if (msg.includes('team needs')) return 'team_incomplete';
  if (msg.includes('best-of-')) return 'invalid_score';
  if (msg.includes('only a participating captain') || msg.includes('only the opposing captain') || msg.includes('only a team captain')) {
    return 'not_allowed';
  }
  return 'unknown';
}

export interface BracketRoundGroup {
  round: number;
  matches: TournamentMatchItem[];
}

export function groupMatchesByRound(matches: readonly TournamentMatchItem[]): BracketRoundGroup[] {
  const map = new Map<number, TournamentMatchItem[]>();
  for (const m of matches) {
    const list = map.get(m.round) ?? [];
    list.push(m);
    map.set(m.round, list);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([round, list]) => ({
      round,
      matches: [...list].sort((x, y) => x.position - y.position),
    }));
}

export function roundLabel(round: number, totalRounds: number, isAr: boolean): string {
  if (totalRounds >= 1 && round === totalRounds) return isAr ? 'النهائي' : 'Grand Final';
  if (totalRounds >= 2 && round === totalRounds - 1) return isAr ? 'نصف النهائي' : 'Semi-Finals';
  if (totalRounds >= 3 && round === totalRounds - 2) return isAr ? 'ربع النهائي' : 'Quarter-Finals';
  return isAr ? \`الجولة \${round}\` : \`Round \${round}\`;
}

export function getCaptainSide(
  match: Pick<TournamentMatchItem, 'participantA' | 'participantB'>,
  myRegistrationId: string | null,
): 'a' | 'b' | null {
  if (!myRegistrationId) return null;
  if (match.participantA === myRegistrationId) return 'a';
  if (match.participantB === myRegistrationId) return 'b';
  return null;
}
`,
);

// ---------------------------------------------------------------------------
// 2. Unit tests for domain rules
// ---------------------------------------------------------------------------
writeFile(
  'src/domain/tournaments/rules.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getCaptainSide,
  groupMatchesByRound,
  mapTournamentError,
  matchEvidencePath,
  roundLabel,
  validateBestOfScore,
  type TournamentMatchItem,
} from './rules';

describe('mobile tournaments domain rules', () => {
  it('validates best-of scores strictly', () => {
    assert.equal(validateBestOfScore(1, 'a', 1, 0), true);
    assert.equal(validateBestOfScore(1, 'a', 2, 0), false);
    assert.equal(validateBestOfScore(3, 'b', 1, 2), true);
    assert.equal(validateBestOfScore(3, 'a', 2, 2), false);
    assert.equal(validateBestOfScore(5, 'a', 3, 2), true);
    assert.equal(validateBestOfScore(7, 'b', 3, 4), true);
  });

  it('generates storage paths matching migration 010 regex', () => {
    const uid = '13dafbaa-42e0-4cff-bfc1-3c0f62ba6644';
    const path = matchEvidencePath(uid, 'image/webp', new Date('2026-12-16T18:00:00Z'), 'ab12cd');
    assert.match(path, new RegExp(\`^\${uid}/[A-Za-z0-9._-]+$\`));
    assert.equal(path.endsWith('.webp'), true);
  });

  it('maps Supabase RPC errors into actionable codes', () => {
    assert.equal(mapTournamentError({ message: 'active seasonal verification required' }), 'verification_required');
    assert.equal(mapTournamentError({ message: '2 roster player(s) need an active seasonal verification' }), 'roster_unverified');
    assert.equal(mapTournamentError({ message: 'tournament is full' }), 'tournament_full');
    assert.equal(mapTournamentError({ message: 'registration is closed' }), 'registration_closed');
    assert.equal(mapTournamentError({ message: 'score does not match a best-of-3 win' }), 'invalid_score');
  });

  it('groups and sorts bracket rounds cleanly', () => {
    const base: Omit<TournamentMatchItem, 'id' | 'round' | 'position'> = {
      tournamentId: 't1',
      participantA: 'r1',
      participantB: 'r2',
      winnerId: null,
      scoreA: null,
      scoreB: null,
      status: 'ready',
      isBye: false,
      scheduledAt: null,
      reportedByRegistration: null,
      evidencePath: null,
    };
    const grouped = groupMatchesByRound([
      { ...base, id: 'm3', round: 2, position: 0 },
      { ...base, id: 'm2', round: 1, position: 1 },
      { ...base, id: 'm1', round: 1, position: 0 },
    ]);
    assert.equal(grouped.length, 2);
    assert.equal(grouped[0]?.round, 1);
    assert.equal(grouped[0]?.matches[0]?.id, 'm1');
    assert.equal(grouped[0]?.matches[1]?.id, 'm2');
    assert.equal(roundLabel(2, 2, true), 'النهائي');
    assert.equal(roundLabel(1, 2, false), 'Semi-Finals');
    assert.equal(getCaptainSide({ participantA: 'r1', participantB: 'r2' }, 'r2'), 'b');
  });
});
`,
);

// ---------------------------------------------------------------------------
// 3. Supabase Tournaments Service
// ---------------------------------------------------------------------------
writeFile(
  'src/services/tournaments/tournamentService.ts',
  `import {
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
import { getSupabaseClient } from '@/lib/supabase';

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
  };
}

export async function fetchTournaments(): Promise<TournamentSummary[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const [tRes, rRes] = await Promise.all([
    supabase
      .from('tournaments')
      .select('id,slug,title,description,rules,prize_pool,team_size,max_participants,best_of,entry_fee_egp,registration_opens_at,registration_closes_at,starts_at,status,winner_registration_id')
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

  const [tRes, regRes, matchRes] = await Promise.all([
    supabase
      .from('tournaments')
      .select('id,slug,title,description,rules,prize_pool,team_size,max_participants,best_of,entry_fee_egp,registration_opens_at,registration_closes_at,starts_at,status,winner_registration_id')
      .eq('id', tournamentId)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('tournament_registrations')
      .select('id,user_id,team_id,status,seed')
      .eq('tournament_id', tournamentId)
      .in('status', ['pending_payment', 'registered'])
      .order('seed', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true }),
    supabase
      .from('tournament_matches')
      .select('id,tournament_id,round,position,participant_a,participant_b,winner_id,score_a,score_b,status,is_bye,scheduled_at,reported_by_registration,evidence_path')
      .eq('tournament_id', tournamentId)
      .order('round', { ascending: true })
      .order('position', { ascending: true }),
  ]);

  if (tRes.error) throw new TournamentActionFailure(mapTournamentError(tRes.error));
  if (!tRes.data) return null;

  const regRows = (regRes.data ?? []) as {
    id: string;
    user_id: string;
    team_id: string | null;
    status: TournamentParticipant['status'];
    seed: number | null;
  }[];

  const userIds = [...new Set(regRows.map((r) => r.user_id))];
  const teamIds = [...new Set(regRows.map((r) => r.team_id).filter((id): id is string => Boolean(id)))];

  const [profilesRes, teamsRes, myTeamsRes] = await Promise.all([
    userIds.length
      ? supabase.from('profiles').select('id,display_name').in('id', userIds)
      : Promise.resolve({ data: [] }),
    teamIds.length
      ? supabase.from('teams').select('id,name,tag').in('id', teamIds)
      : Promise.resolve({ data: [] }),
    userId && Number((tRes.data as Record<string, unknown>).team_size) === 5
      ? supabase.from('teams').select('id,name,tag').eq('captain_id', userId).is('deleted_at', null)
      : Promise.resolve({ data: [] }),
  ]);

  const profileMap = new Map(
    ((profilesRes.data ?? []) as { id: string; display_name: string | null }[]).map((p) => [
      p.id,
      p.display_name?.trim() || 'Player',
    ]),
  );
  const teamMap = new Map(
    ((teamsRes.data ?? []) as { id: string; name: string; tag: string }[]).map((t) => [
      t.id,
      \`[\${t.tag}] \${t.name}\`,
    ]),
  );

  const participants: TournamentParticipant[] = regRows.map((r) => ({
    registrationId: r.id,
    userId: r.user_id,
    teamId: r.team_id,
    label: (r.team_id ? teamMap.get(r.team_id) : null) ?? profileMap.get(r.user_id) ?? 'Player',
    status: r.status,
    seed: r.seed,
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
  }));

  const myRegistration = userId ? participants.find((p) => p.userId === userId) ?? null : null;
  const myCaptainedTeams = ((myTeamsRes.data ?? []) as UserTeamOption[]);

  return {
    tournament: toSummary(tRes.data as Record<string, unknown>, participants.length),
    participants,
    matches,
    myRegistration,
    myCaptainedTeams,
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
`,
);

// ---------------------------------------------------------------------------
// 4. Tournaments List Screen (src/app/tournaments/index.tsx)
// ---------------------------------------------------------------------------
writeFile(
  'src/app/tournaments/index.tsx',
  `import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Award, Calendar, ChevronRight, Flame, Swords, Trophy, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import type { TournamentStatus, TournamentSummary } from '@/domain/tournaments/rules';
import { useLocale } from '@/hooks/useLocale';
import { fetchTournaments } from '@/services/tournaments/tournamentService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

type FormatFilter = 'all' | '5' | '1';

function formatShortDate(iso: string, isAr: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusMeta(status: TournamentStatus, isAr: boolean): { label: string; color: string; bg: string } {
  switch (status) {
    case 'in_progress':
      return { label: isAr ? 'جارية الآن' : 'LIVE', color: colors.danger, bg: colors.dangerMuted };
    case 'registration':
      return { label: isAr ? 'التسجيل مفتوح' : 'OPEN', color: colors.goldHighlight, bg: colors.goldMuted };
    case 'completed':
      return { label: isAr ? 'مكتملة' : 'COMPLETED', color: colors.success, bg: colors.successMuted };
    default:
      return { label: isAr ? 'ملغاة' : 'CANCELLED', color: colors.textSecondary, bg: colors.chip };
  }
}

export default function TournamentsListScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const [filter, setFilter] = useState<FormatFilter>('all');

  const query = useQuery({
    queryKey: ['tournaments', 'list'],
    queryFn: fetchTournaments,
  });

  const filtered = useMemo(() => {
    const rows = query.data ?? [];
    if (filter === 'all') return rows;
    return rows.filter((t) => String(t.teamSize) === filter);
  }, [query.data, filter]);

  const liveCount = useMemo(() => (query.data ?? []).filter((t) => t.status === 'in_progress').length, [query.data]);
  const openCount = useMemo(() => (query.data ?? []).filter((t) => t.status === 'registration').length, [query.data]);

  const openDetail = (t: TournamentSummary) => {
    router.push(\`/tournaments/\${t.id}\` as Href);
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'ساحة البطولات' : 'MOBA PRO Tournaments'}
            subtitle={isAr ? 'بطولات رسمية 1v1 و 5v5 وجداول مواجهات مباشرة' : 'Official 1v1 & 5v5 brackets & live match tracking'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroBanner}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.trophyWrap}>
                <Trophy size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'بطولات الموسم التنافسية' : 'Seasonal Competitive Arena'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'التسجيل يتطلب توثيق حسابك الموسمي (90 يوم) لضمان عدالة المنافسة.'
                    : 'Active 90-day player verification is required to join official brackets.'}
                </Text>
              </View>
            </View>
            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Flame size={14} color={colors.danger} />
                <Text numeric style={styles.kpiValue}>{liveCount}</Text>
                <Text style={styles.kpiLabel}>{isAr ? 'جارية الآن' : 'Live'}</Text>
              </View>
              <View style={styles.kpiBox}>
                <Swords size={14} color={colors.goldHighlight} />
                <Text numeric style={styles.kpiValue}>{openCount}</Text>
                <Text style={styles.kpiLabel}>{isAr ? 'مفتوحة للتسجيل' : 'Open'}</Text>
              </View>
            </View>
          </GradientCard>

          <View style={styles.filterRow}>
            {(
              [
                { key: 'all', label: isAr ? 'الكل' : 'All' },
                { key: '5', label: isAr ? 'فرق 5v5' : '5v5 Teams' },
                { key: '1', label: isAr ? 'فردي 1v1' : '1v1 Solo' },
              ] as const
            ).map((item) => {
              const active = filter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {query.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
              <Text style={styles.muted}>{isAr ? 'جاري تحميل البطولات...' : 'Loading tournaments...'}</Text>
            </View>
          ) : query.isError ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.errorText}>
                {isAr ? 'تعذر تحميل البطولات. تأكد من اتصالك بالإنترنت وحاول مجدداً.' : 'Could not load tournaments. Check your connection and retry.'}
              </Text>
              <Pressable onPress={() => void query.refetch()} style={styles.retryBtn}>
                <Text style={styles.retryText}>{isAr ? 'إعادة المحاولة' : 'Retry'}</Text>
              </Pressable>
            </GradientCard>
          ) : filtered.length === 0 ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Trophy size={32} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>{isAr ? 'لا توجد بطولات حالياً' : 'No tournaments yet'}</Text>
              <Text style={styles.muted}>
                {isAr
                  ? 'سيتم الإعلان عن البطولات القادمة قريباً من إدارة MOBA PRO.'
                  : 'Upcoming tournaments will appear here as soon as they are published.'}
              </Text>
            </GradientCard>
          ) : (
            filtered.map((t, index) => {
              const meta = statusMeta(t.status, isAr);
              const prize = t.prizePool ? (isAr ? t.prizePool.ar : t.prizePool.en) : null;
              return (
                <Animated.View key={t.id} entering={FadeInDown.delay(index * 45).duration(260)}>
                  <Pressable onPress={() => openDetail(t)} style={({ pressed }) => [pressed && styles.pressed]}>
                    <GradientCard contentStyle={styles.card}>
                      <View style={styles.cardHead}>
                        <View style={styles.badgesRow}>
                          <View style={[styles.pill, { backgroundColor: meta.bg, borderColor: meta.color }]}>
                            <Text style={[styles.pillText, { color: meta.color }]}>{meta.label}</Text>
                          </View>
                          <View style={styles.formatPill}>
                            <Text numeric style={styles.formatText}>
                              {t.teamSize === 5 ? '5v5' : '1v1'} • BO{t.bestOf}
                            </Text>
                          </View>
                        </View>
                        <ChevronRight size={18} color={colors.textSecondary} />
                      </View>

                      <Text style={styles.cardTitle}>{isAr ? t.title.ar : t.title.en}</Text>

                      {prize ? (
                        <View style={styles.prizeRow}>
                          <Award size={15} color={colors.goldHighlight} />
                          <Text style={styles.prizeText}>{prize}</Text>
                        </View>
                      ) : null}

                      <View style={styles.metaGrid}>
                        <View style={styles.metaItem}>
                          <Users size={14} color={colors.primaryHover} />
                          <Text numeric style={styles.metaText}>
                            {t.registeredCount} / {t.maxParticipants}
                          </Text>
                        </View>
                        <View style={styles.metaItem}>
                          <Calendar size={14} color={colors.textSecondary} />
                          <Text style={styles.metaText}>{formatShortDate(t.startsAt, isAr)}</Text>
                        </View>
                        <View style={styles.feePill}>
                          <Text numeric style={styles.feeText}>
                            {t.entryFeeEgp > 0 ? \`\${t.entryFeeEgp} EGP\` : isAr ? 'مجاني' : 'FREE'}
                          </Text>
                        </View>
                      </View>
                    </GradientCard>
                  </Pressable>
                </Animated.View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  flex: { flex: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  heroBanner: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  trophyWrap: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  kpiRow: { flexDirection: 'row', gap: spacing.sm },
  kpiBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.65)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiValue: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black },
  kpiLabel: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primaryMuted, borderColor: colors.goldHighlight },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.goldHighlight },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  errorText: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'center' },
  retryBtn: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  retryText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  card: { padding: spacing.lg, gap: spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1 },
  pillText: { fontSize: fontSize.xs, fontWeight: fontWeight.black },
  formatPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  formatText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  cardTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  prizeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prizeText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  metaGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  feePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.goldMuted,
  },
  feeText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
});
`,
);

// ---------------------------------------------------------------------------
// 5. Tournament Detail, Registration & Interactive Bracket Screen
// ---------------------------------------------------------------------------
writeFile(
  'src/app/tournaments/[id].tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  getCaptainSide,
  groupMatchesByRound,
  MAX_DISPUTE_REASON,
  MIN_DISPUTE_REASON,
  requiredWinsForBestOf,
  roundLabel,
  validateBestOfScore,
  type TournamentActionError,
  type TournamentMatchItem,
} from '@/domain/tournaments/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  confirmMatchResult,
  disputeMatchResult,
  fetchTournamentDetail,
  registerForTournament,
  reportMatchResult,
  TournamentActionFailure,
  withdrawTournamentRegistration,
  type EvidenceFile,
} from '@/services/tournaments/tournamentService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const ERROR_MESSAGES: Record<TournamentActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت لتنفيذ العملية.', en: 'Internet connection is required.' },
  signed_out: { ar: 'سجل دخولك أولاً للمشاركة في البطولات.', en: 'Please sign in first.' },
  verification_required: { ar: 'مطلوب توثيق حسابك الموسمي (90 يوم) قبل التسجيل.', en: 'Active 90-day player verification is required.' },
  roster_unverified: { ar: 'بعض لاعبي الفريق غير موثقين موسمياً. لازم كل التشكيلة الأساسية تكون موثقة.', en: 'All main team roster players must have active seasonal verification.' },
  registration_closed: { ar: 'التسجيل في هذه البطولة مغلق حالياً.', en: 'Registration is currently closed.' },
  tournament_full: { ar: 'اكتمل العدد الأقصى للمشاركين في البطولة.', en: 'This tournament is full.' },
  already_registered: { ar: 'أنت (أو أحد لاعبي الفريق) مسجل بالفعل في البطولة.', en: 'Already registered in this tournament.' },
  team_incomplete: { ar: 'الفريق يحتاج 5 لاعبين أساسيين على الأقل للتسجيل.', en: 'Your team needs at least 5 main players.' },
  upload_failed: { ar: 'فشل رفع لقطة الإثبات. تأكد أن حجمها أقل من 5 ميجا.', en: 'Failed to upload screenshot (max 5 MB).' },
  invalid_score: { ar: 'النتيجة غير مطابقة لنظام Best-of الخاص بالبطولة.', en: 'Score does not match the tournament Best-of format.' },
  not_allowed: { ar: 'ليس لديك صلاحية تنفيذ هذا الإجراء في هذه المباراة.', en: 'You are not allowed to perform this action.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مرة أخرى.', en: 'Something went wrong. Please try again.' },
};

type ActiveModal =
  | { kind: 'report'; match: TournamentMatchItem }
  | { kind: 'dispute'; match: TournamentMatchItem }
  | null;

export default function TournamentDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const tournamentId = typeof id === 'string' ? id : '';
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Modal state for Reporting / Disputing a match
  const [modal, setModal] = useState<ActiveModal>(null);
  const [winnerSide, setWinnerSide] = useState<'a' | 'b'>('a');
  const [scoreA, setScoreA] = useState('1');
  const [scoreB, setScoreB] = useState('0');
  const [disputeReason, setDisputeReason] = useState('');
  const [evidence, setEvidence] = useState<EvidenceFile | null>(null);

  const detailQuery = useQuery({
    queryKey: ['tournaments', 'detail', tournamentId, userId],
    enabled: Boolean(tournamentId),
    queryFn: () => fetchTournamentDetail(tournamentId, userId),
  });

  const verificationQuery = useQuery({
    queryKey: ['verification', 'summary', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchPlayerVerification(userId),
  });

  const detail = detailQuery.data;
  const isVerified = verificationQuery.data?.effectiveStatus === 'approved';

  const participantById = useMemo(
    () => new Map((detail?.participants ?? []).map((p) => [p.registrationId, p])),
    [detail?.participants],
  );
  const rounds = useMemo(() => groupMatchesByRound(detail?.matches ?? []), [detail?.matches]);

  const refreshAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['tournaments', 'detail', tournamentId] }),
      qc.invalidateQueries({ queryKey: ['tournaments', 'list'] }),
    ]);
  };

  const showError = (err: unknown) => {
    const code: TournamentActionError = err instanceof TournamentActionFailure ? err.code : 'unknown';
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERROR_MESSAGES[code]));
  };

  const handleRegister = async () => {
    if (!detail) return;
    if (!userId) {
      router.push('/auth/login' as Href);
      return;
    }
    if (!isVerified) {
      router.push('/account/verify' as Href);
      return;
    }
    const teamId = detail.tournament.teamSize === 5 ? selectedTeamId ?? detail.myCaptainedTeams[0]?.id ?? null : null;
    if (detail.tournament.teamSize === 5 && !teamId) {
      Alert.alert(
        tx({ ar: 'مطلوب فريق', en: 'Team required' }),
        tx({ ar: 'هذه البطولة لفرق 5v5. يجب أن تكون كابتن فريق لتسجيله.', en: 'This is a 5v5 tournament. You need to captain a team to register.' }),
      );
      return;
    }

    setBusy(true);
    try {
      await registerForTournament(detail.tournament.id, teamId);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshAll();
      Alert.alert(
        tx({ ar: 'تم التسجيل بنجاح!', en: 'Registered!' }),
        tx({ ar: 'تم تسجيلك في البطولة. تابع شاشة الجدول لمعرفة خصمك وموعد المباراة.', en: 'You are registered. Check the bracket once it goes live.' }),
      );
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    const regId = detail?.myRegistration?.registrationId;
    if (!regId) return;
    setBusy(true);
    try {
      await withdrawTournamentRegistration(regId);
      await refreshAll();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const openReportModal = (match: TournamentMatchItem) => {
    const wins = requiredWinsForBestOf(detail?.tournament.bestOf ?? 1);
    setWinnerSide('a');
    setScoreA(String(wins));
    setScoreB('0');
    setEvidence(null);
    setModal({ kind: 'report', match });
  };

  const openDisputeModal = (match: TournamentMatchItem) => {
    setDisputeReason('');
    setEvidence(null);
    setModal({ kind: 'dispute', match });
  };

  const pickEvidence = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(tx({ ar: 'إذن الصور مطلوب', en: 'Photo access required' }), tx({ ar: 'اسمح للتطبيق باختيار لقطة النتيجة من المعرض.', en: 'Allow photo access to upload match evidence.' }));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
      exif: false,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    setEvidence({ uri: asset.uri, mimeType: asset.mimeType });
  };

  const submitModal = async () => {
    if (!modal || !userId || !detail) return;

    if (modal.kind === 'report') {
      const a = Number(scoreA);
      const b = Number(scoreB);
      if (!validateBestOfScore(detail.tournament.bestOf, winnerSide, a, b)) {
        Alert.alert(tx({ ar: 'نتيجة غير صحيحة', en: 'Invalid score' }), tx(ERROR_MESSAGES.invalid_score));
        return;
      }
      if (!evidence) {
        Alert.alert(tx({ ar: 'صورة النتيجة مطلوبة', en: 'Screenshot required' }), tx({ ar: 'ارفع لقطة شاشة نهاية المباراة لتأكيد النتيجة.', en: 'Upload the end-of-match screenshot.' }));
        return;
      }
      const winnerId = winnerSide === 'a' ? modal.match.participantA : modal.match.participantB;
      if (!winnerId) return;

      setBusy(true);
      try {
        await reportMatchResult({
          userId,
          matchId: modal.match.id,
          winnerId,
          scoreA: a,
          scoreB: b,
          evidence,
        });
        setModal(null);
        await refreshAll();
        Alert.alert(tx({ ar: 'تم إرسال النتيجة', en: 'Result submitted' }), tx({ ar: 'في انتظار تأكيد الخصم أو اعتماد طاقم التحكيم.', en: 'Awaiting opponent confirmation.' }));
      } catch (e) {
        showError(e);
      } finally {
        setBusy(false);
      }
      return;
    }

    // Dispute flow
    if (disputeReason.trim().length < MIN_DISPUTE_REASON) {
      Alert.alert(
        tx({ ar: 'وضح سبب الاعتراض', en: 'Describe the issue' }),
        tx({ ar: \`اكتب سبب الاعتراض (\${MIN_DISPUTE_REASON} أحرف على الأقل).\`, en: \`Enter at least \${MIN_DISPUTE_REASON} characters.\` }),
      );
      return;
    }

    setBusy(true);
    try {
      await disputeMatchResult({
        userId,
        matchId: modal.match.id,
        reason: disputeReason.slice(0, MAX_DISPUTE_REASON),
        evidence,
      });
      setModal(null);
      await refreshAll();
      Alert.alert(
        tx({ ar: 'تم فتح النزاع', en: 'Dispute opened' }),
        tx({ ar: 'تم تحويل المباراة إلى طاقم تحكيم MOBA PRO للفصل فيها.', en: 'The match has been escalated to MOBA PRO referees.' }),
      );
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmMatch = async (matchId: string) => {
    setBusy(true);
    try {
      await confirmMatchResult(matchId);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshAll();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const t = detail?.tournament;
  const myRegId = detail?.myRegistration?.registrationId ?? null;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={detailQuery.isRefetching}
              onRefresh={() => void detailQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={t ? (isAr ? t.title.ar : t.title.en) : isAr ? 'تفاصيل البطولة' : 'Tournament'}
            subtitle={t ? \`\${t.teamSize === 5 ? '5v5' : '1v1'} • BO\${t.bestOf} • \${t.status}\` : undefined}
          />

          {detailQuery.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : !detail || !t ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.muted}>{isAr ? 'البطولة غير موجودة أو تم حذفها.' : 'Tournament not found.'}</Text>
            </GradientCard>
          ) : (
            <>
              {/* Hero Summary */}
              <GradientCard variant="highlight" contentStyle={styles.block}>
                {t.prizePool ? (
                  <View style={styles.prizeBanner}>
                    <Award size={18} color={colors.goldHighlight} />
                    <Text style={styles.prizeText}>{isAr ? t.prizePool.ar : t.prizePool.en}</Text>
                  </View>
                ) : null}

                {t.description ? (
                  <Text style={styles.bodyText}>{isAr ? t.description.ar : t.description.en}</Text>
                ) : null}

                <View style={styles.statsRow}>
                  <View style={styles.statChip}>
                    <Users size={14} color={colors.primaryHover} />
                    <Text numeric style={styles.statText}>
                      {t.registeredCount}/{t.maxParticipants}
                    </Text>
                  </View>
                  <View style={styles.statChip}>
                    <Swords size={14} color={colors.goldHighlight} />
                    <Text numeric style={styles.statText}>BO{t.bestOf}</Text>
                  </View>
                  <View style={styles.statChip}>
                    <Trophy size={14} color={colors.success} />
                    <Text numeric style={styles.statText}>
                      {t.entryFeeEgp > 0 ? \`\${t.entryFeeEgp} EGP\` : isAr ? 'مجاني' : 'Free'}
                    </Text>
                  </View>
                </View>

                {/* Registration / Verification Gate */}
                {t.status === 'registration' ? (
                  detail.myRegistration ? (
                    <View style={styles.registeredBox}>
                      <View style={styles.rowGap}>
                        <CheckCircle2 size={18} color={colors.success} />
                        <Text style={styles.registeredText}>
                          {isAr ? 'أنت مسجل في هذه البطولة' : 'You are registered'} ({detail.myRegistration.label})
                        </Text>
                      </View>
                      <Pressable onPress={() => void handleWithdraw()} disabled={busy} style={styles.withdrawBtn}>
                        <Text style={styles.withdrawText}>{isAr ? 'انسحاب' : 'Withdraw'}</Text>
                      </Pressable>
                    </View>
                  ) : !userId ? (
                    <GradientButton
                      label={isAr ? 'سجل الدخول للمشاركة' : 'Sign in to register'}
                      onPress={() => router.push('/auth/login' as Href)}
                    />
                  ) : !isVerified ? (
                    <View style={styles.verifyGate}>
                      <View style={styles.rowGap}>
                        <ShieldAlert size={18} color={colors.goldHighlight} />
                        <Text style={styles.verifyText}>
                          {isAr
                            ? 'يجب توثيق حسابك الموسمي (90 يوم) قبل التسجيل في البطولة.'
                            : 'Complete your 90-day seasonal verification to register.'}
                        </Text>
                      </View>
                      <GradientButton
                        label={isAr ? 'توثيق الحساب الآن' : 'Verify Account Now'}
                        variant="gold"
                        onPress={() => router.push('/account/verify' as Href)}
                      />
                    </View>
                  ) : (
                    <View style={styles.regActionBox}>
                      {t.teamSize === 5 ? (
                        detail.myCaptainedTeams.length > 0 ? (
                          <View style={styles.teamsWrap}>
                            <Text style={styles.smallLabel}>{isAr ? 'اختر فريقك:' : 'Select your team:'}</Text>
                            <View style={styles.chipsRow}>
                              {detail.myCaptainedTeams.map((team) => {
                                const active = (selectedTeamId ?? detail.myCaptainedTeams[0]?.id) === team.id;
                                return (
                                  <Pressable
                                    key={team.id}
                                    onPress={() => setSelectedTeamId(team.id)}
                                    style={[styles.teamChip, active && styles.teamChipActive]}
                                  >
                                    <Text style={styles.teamChipText}>[{team.tag}] {team.name}</Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        ) : (
                          <Text style={styles.warnText}>
                            {isAr ? 'بطولة 5v5 تتطلب أن تكون كابتن فريق مكون من 5 لاعبين موثقين.' : '5v5 requires captaining a team with 5 verified players.'}
                          </Text>
                        )
                      ) : null}
                      <GradientButton
                        label={
                          busy
                            ? isAr ? 'جاري التسجيل...' : 'Registering...'
                            : isAr ? 'تسجيل في البطولة' : 'Register for Tournament'
                        }
                        variant="gold"
                        disabled={busy}
                        onPress={() => void handleRegister()}
                      />
                    </View>
                  )
                ) : null}
              </GradientCard>

              {/* Bracket Section */}
              <View style={styles.sectionHead}>
                <Swords size={18} color={colors.goldHighlight} />
                <Text style={styles.sectionTitle}>{isAr ? 'جدول المواجهات (Bracket)' : 'Tournament Bracket'}</Text>
              </View>

              {rounds.length === 0 ? (
                <GradientCard contentStyle={styles.centerBox}>
                  <ShieldCheck size={28} color={colors.textSecondary} />
                  <Text style={styles.muted}>
                    {isAr
                      ? 'سيظهر جدول المواجهات فور إغلاق التسجيل وتوليد الـ Bracket من الإدارة.'
                      : 'The bracket will appear once registration closes and matches are seeded.'}
                  </Text>
                </GradientCard>
              ) : (
                rounds.map((group) => (
                  <View key={group.round} style={styles.roundSection}>
                    <Text style={styles.roundTitle}>{roundLabel(group.round, rounds.length, isAr)}</Text>
                    {group.matches.map((m) => {
                      const labelA = m.participantA ? (participantById.get(m.participantA)?.label ?? 'Player A') : 'TBD';
                      const labelB = m.participantB ? (participantById.get(m.participantB)?.label ?? 'Player B') : 'TBD';
                      const mySide = getCaptainSide(m, myRegId);
                      const canReport = Boolean(mySide && m.status === 'ready');
                      const canConfirmOrDispute = Boolean(
                        mySide &&
                          m.status === 'awaiting_confirmation' &&
                          m.reportedByRegistration &&
                          m.reportedByRegistration !== myRegId,
                      );

                      return (
                        <GradientCard key={m.id} contentStyle={styles.matchCard}>
                          <View style={styles.matchTop}>
                            <Text numeric style={styles.matchNum}>
                              #{m.position + 1}
                            </Text>
                            <View
                              style={[
                                styles.statusTag,
                                m.status === 'disputed' && styles.tagDanger,
                                m.status === 'completed' && styles.tagWin,
                                m.status === 'awaiting_confirmation' && styles.tagGold,
                              ]}
                            >
                              <Text style={styles.statusTagText}>{m.isBye ? 'BYE' : m.status}</Text>
                            </View>
                          </View>

                          <View style={styles.teamLine}>
                            <Text
                              style={[styles.teamLabel, m.winnerId === m.participantA && styles.winnerText]}
                              numberOfLines={1}
                            >
                              {labelA}
                            </Text>
                            <Text numeric style={styles.scoreNum}>{m.scoreA ?? '—'}</Text>
                          </View>
                          <View style={styles.divider} />
                          <View style={styles.teamLine}>
                            <Text
                              style={[styles.teamLabel, m.winnerId === m.participantB && styles.winnerText]}
                              numberOfLines={1}
                            >
                              {labelB}
                            </Text>
                            <Text numeric style={styles.scoreNum}>{m.scoreB ?? '—'}</Text>
                          </View>

                          {canReport ? (
                            <View style={styles.matchActions}>
                              <GradientButton
                                label={isAr ? 'تسليم النتيجة + صورة الإثبات' : 'Report Match Result'}
                                onPress={() => openReportModal(m)}
                              />
                            </View>
                          ) : null}

                          {canConfirmOrDispute ? (
                            <View style={styles.dualActions}>
                              <Pressable
                                onPress={() => void handleConfirmMatch(m.id)}
                                disabled={busy}
                                style={[styles.smallActionBtn, styles.confirmBtn]}
                              >
                                <CheckCircle2 size={14} color={colors.text} />
                                <Text style={styles.smallActionText}>{isAr ? 'تأكيد النتيجة' : 'Confirm'}</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => openDisputeModal(m)}
                                disabled={busy}
                                style={[styles.smallActionBtn, styles.disputeBtn]}
                              >
                                <AlertTriangle size={14} color={colors.danger} />
                                <Text style={[styles.smallActionText, { color: colors.danger }]}>
                                  {isAr ? 'اعتراض / نزاع' : 'Dispute'}
                                </Text>
                              </Pressable>
                            </View>
                          ) : null}

                          {m.status === 'disputed' ? (
                            <Text style={styles.disputeNotice}>
                              {isAr ? 'النزاع قيد المراجعة من طاقم تحكيم MOBA PRO.' : 'Dispute under review by MOBA PRO referees.'}
                            </Text>
                          ) : null}
                        </GradientCard>
                      );
                    })}
                  </View>
                ))
              )}

              {/* Registered Roster List */}
              {detail.participants.length > 0 ? (
                <GradientCard contentStyle={styles.block}>
                  <Text style={styles.sectionTitle}>
                    {isAr ? \`المشاركون المسجلون (\${detail.participants.length})\` : \`Registered (\${detail.participants.length})\`}
                  </Text>
                  <View style={styles.chipsRow}>
                    {detail.participants.map((p, idx) => (
                      <View key={p.registrationId} style={styles.playerPill}>
                        <Text numeric style={styles.seedNum}>#{p.seed ?? idx + 1}</Text>
                        <Text style={styles.playerName}>{p.label}</Text>
                      </View>
                    ))}
                  </View>
                </GradientCard>
              ) : null}
            </>
          )}
        </ScrollView>

        {/* Report / Dispute Modal */}
        <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={() => setModal(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>
                  {modal?.kind === 'report'
                    ? isAr ? 'تسليم نتيجة المباراة' : 'Report Match Result'
                    : isAr ? 'فتح نزاع تحكيمي' : 'Open Match Dispute'}
                </Text>
                <Pressable onPress={() => setModal(null)} hitSlop={8}>
                  <X size={20} color={colors.textSecondary} />
                </Pressable>
              </View>

              {modal?.kind === 'report' ? (
                <>
                  <Text style={styles.smallLabel}>{isAr ? 'اختر الفائز:' : 'Select Winner:'}</Text>
                  <View style={styles.dualActions}>
                    <Pressable
                      onPress={() => {
                        setWinnerSide('a');
                        setScoreA(String(requiredWinsForBestOf(t?.bestOf ?? 1)));
                      }}
                      style={[styles.teamChip, winnerSide === 'a' && styles.teamChipActive, styles.flex]}
                    >
                      <Text style={styles.teamChipText} numberOfLines={1}>
                        {modal.match.participantA ? (participantById.get(modal.match.participantA)?.label ?? 'Side A') : 'Side A'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setWinnerSide('b');
                        setScoreB(String(requiredWinsForBestOf(t?.bestOf ?? 1)));
                      }}
                      style={[styles.teamChip, winnerSide === 'b' && styles.teamChipActive, styles.flex]}
                    >
                      <Text style={styles.teamChipText} numberOfLines={1}>
                        {modal.match.participantB ? (participantById.get(modal.match.participantB)?.label ?? 'Side B') : 'Side B'}
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.dualActions}>
                    <View style={styles.flex}>
                      <Text style={styles.smallLabel}>{isAr ? 'نقاط الطرف A' : 'Score A'}</Text>
                      <TextInput
                        value={scoreA}
                        onChangeText={setScoreA}
                        keyboardType="number-pad"
                        style={styles.input}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.smallLabel}>{isAr ? 'نقاط الطرف B' : 'Score B'}</Text>
                      <TextInput
                        value={scoreB}
                        onChangeText={setScoreB}
                        keyboardType="number-pad"
                        style={styles.input}
                      />
                    </View>
                  </View>
                </>
              ) : (
                <View>
                  <Text style={styles.smallLabel}>{isAr ? 'سبب الاعتراض:' : 'Dispute Reason:'}</Text>
                  <TextInput
                    value={disputeReason}
                    onChangeText={setDisputeReason}
                    multiline
                    numberOfLines={3}
                    placeholder={isAr ? 'اشرح المشكلة بوضوح للتحكيم...' : 'Explain the issue clearly for referees...'}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.textArea]}
                  />
                </View>
              )}

              <Pressable onPress={() => void pickEvidence()} style={styles.pickBtn}>
                <Camera size={18} color={colors.goldHighlight} />
                <Text style={styles.pickBtnText}>
                  {evidence
                    ? isAr ? 'تغيير لقطة الإثبات' : 'Change Screenshot'
                    : isAr ? 'اختيار لقطة شاشة النتيجة' : 'Pick Match Screenshot'}
                </Text>
              </Pressable>

              {evidence ? (
                <Image source={{ uri: evidence.uri }} style={styles.evidencePreview} contentFit="contain" />
              ) : null}

              <GradientButton
                label={busy ? (isAr ? 'جاري الإرسال...' : 'Submitting...') : isAr ? 'إرسال واعتماد' : 'Submit'}
                variant={modal?.kind === 'report' ? 'gold' : 'primary'}
                disabled={busy}
                onPress={() => void submitModal()}
              />
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  block: { padding: spacing.lg, gap: spacing.md },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  prizeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.4)',
  },
  prizeText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  bodyText: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.65)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  registeredBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successMuted,
    borderWidth: 1,
    borderColor: colors.success,
  },
  rowGap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  registeredText: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  withdrawBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerMuted,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  withdrawText: { color: colors.danger, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  verifyGate: { gap: spacing.sm },
  verifyText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  regActionBox: { gap: spacing.sm },
  teamsWrap: { gap: spacing.xs },
  smallLabel: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  warnText: { color: colors.warning, fontSize: fontSize.xs, textAlign: 'left' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  teamChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  teamChipActive: { borderColor: colors.goldHighlight, backgroundColor: colors.primaryMuted },
  teamChipText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  roundSection: { gap: spacing.sm },
  roundTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.black, textAlign: 'left' },
  matchCard: { padding: spacing.md, gap: spacing.xs },
  matchTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  matchNum: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  statusTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
  },
  tagDanger: { backgroundColor: colors.dangerMuted },
  tagWin: { backgroundColor: colors.successMuted },
  tagGold: { backgroundColor: colors.goldMuted },
  statusTagText: { color: colors.text, fontSize: 10, fontWeight: fontWeight.bold },
  teamLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  teamLabel: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, textAlign: 'left' },
  winnerText: { color: colors.goldHighlight, fontWeight: fontWeight.black },
  scoreNum: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, minWidth: 24, textAlign: 'center' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  matchActions: { marginTop: spacing.sm },
  dualActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  smallActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  confirmBtn: { backgroundColor: colors.successMuted, borderColor: colors.success },
  disputeBtn: { backgroundColor: colors.dangerMuted, borderColor: colors.danger },
  smallActionText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  disputeNotice: { color: colors.warning, fontSize: fontSize.xs, marginTop: 4, textAlign: 'left' },
  playerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  seedNum: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  playerName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.glowBorder,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
    marginTop: 4,
  },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.goldHighlight,
    backgroundColor: colors.background,
  },
  pickBtnText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  evidencePreview: { width: '100%', height: 150, borderRadius: radius.md, backgroundColor: colors.background },
});
`,
);

// ---------------------------------------------------------------------------
// 6. Upgrade Compete Tab to link directly to /tournaments
// ---------------------------------------------------------------------------
writeFile(
  'src/app/(tabs)/compete.tsx',
  `import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { GitCompare, ShieldAlert, Swords, Trophy } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { useHeroes } from '@/db';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

export default function CompeteScreen() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const heroes = useHeroes({});
  const heroCount = heroes.data?.length ?? 133;

  const openTournaments = () => router.push('/tournaments' as Href);

  return (
    <Screen title={t('compete.title')} subtitle={t('compete.subtitle')}>
      {/* Esports Arena Spotlight: 5v5 Draft Assistant */}
      <Animated.View entering={FadeInDown.duration(320)}>
        <Pressable onPress={() => router.push('/draft')} style={({ pressed }) => [pressed && styles.pressed]}>
          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.goldBadge}>
                <Swords size={12} color={colors.background} strokeWidth={2.5} />
                <Text style={styles.goldBadgeText}>{isAr ? 'مساعد الدرافت 5v5' : '5v5 DRAFT ARENA'}</Text>
              </View>
              <View style={styles.countPill}>
                <Text numeric style={styles.countText}>
                  {heroCount} {isAr ? 'بطل' : 'Heroes'}
                </Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>{t('compete.draft')}</Text>
            <Text style={styles.heroDesc}>{t('compete.draftDesc')}</Text>

            <View style={styles.ctaRow}>
              <GradientButton
                label={isAr ? 'ابدأ الدرافت الآن' : 'Launch Draft'}
                variant="gold"
                onPress={() => router.push('/draft')}
              />
            </View>
          </GradientCard>
        </Pressable>
      </Animated.View>

      {/* 2-Column Glowing Tactical Tools Grid */}
      <Animated.View entering={FadeInDown.delay(90).duration(320)} style={styles.grid}>
        <Pressable
          onPress={() => router.push('/counters')}
          style={({ pressed }) => [styles.gridItem, pressed && styles.pressed]}
        >
          <GradientCard contentStyle={styles.toolCard}>
            <LinearGradient
              colors={['rgba(239,68,68,0.28)', 'rgba(239,68,68,0.06)']}
              style={[styles.toolIcon, { borderColor: 'rgba(239,68,68,0.55)' }]}
            >
              <ShieldAlert size={24} color={colors.danger} />
            </LinearGradient>
            <Text style={styles.toolTitle}>{t('compete.counters')}</Text>
            <Text style={styles.toolDesc} numberOfLines={2}>
              {t('compete.countersDesc')}
            </Text>
          </GradientCard>
        </Pressable>

        <Pressable
          onPress={() => router.push('/compare')}
          style={({ pressed }) => [styles.gridItem, pressed && styles.pressed]}
        >
          <GradientCard contentStyle={styles.toolCard}>
            <LinearGradient
              colors={['rgba(245,158,11,0.28)', 'rgba(245,158,11,0.06)']}
              style={[styles.toolIcon, { borderColor: 'rgba(245,158,11,0.55)' }]}
            >
              <GitCompare size={24} color={colors.goldHighlight} />
            </LinearGradient>
            <Text style={styles.toolTitle}>{t('compete.compare')}</Text>
            <Text style={styles.toolDesc} numberOfLines={2}>
              {t('compete.compareDesc')}
            </Text>
          </GradientCard>
        </Pressable>
      </Animated.View>

      {/* Live MOBA PRO Tournaments & Brackets */}
      <Animated.View entering={FadeInDown.delay(160).duration(320)}>
        <Pressable onPress={openTournaments} style={({ pressed }) => [pressed && styles.pressed]}>
          <GradientCard contentStyle={styles.bracketCard}>
            <View style={styles.bracketHeader}>
              <View style={styles.bracketTitleRow}>
                <LinearGradient colors={gradients.gold} style={styles.trophyBadge}>
                  <Trophy size={16} color={colors.background} />
                </LinearGradient>
                <View style={styles.flex}>
                  <Text style={styles.bracketTitle}>
                    {isAr ? 'بطولات MOBA PRO وجداول المواجهات' : 'MOBA PRO Tournaments & Brackets'}
                  </Text>
                  <Text style={styles.bracketSub}>
                    {isAr ? 'تسجيل 1v1 و 5v5، نتائج مباشرة، وتحكيم رسمي' : '1v1 & 5v5 registration, live brackets & match reporting'}
                  </Text>
                </View>
              </View>
              <View style={styles.livePill}>
                <Text style={styles.liveText}>{isAr ? 'مفتوح' : 'LIVE'}</Text>
              </View>
            </View>

            <View style={styles.bracketPreview}>
              <View style={styles.matchBox}>
                <View style={styles.teamRow}>
                  <Ionicons name="shield" size={14} color={colors.goldHighlight} />
                  <Text style={styles.teamName}>5v5 TEAMS & 1v1 SOLO</Text>
                  <Text numeric style={styles.scoreGold}>BO3 / BO5</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.teamRow}>
                  <Ionicons name="flame" size={14} color={colors.primaryHover} />
                  <Text style={styles.teamName}>SINGLE ELIMINATION BRACKET</Text>
                  <Text numeric style={styles.scoreMuted}>VERIFIED</Text>
                </View>
              </View>
            </View>

            <GradientButton
              label={isAr ? 'دخول ساحة البطولات' : 'Enter Tournaments Arena'}
              variant="gold"
              onPress={openTournaments}
            />
          </GradientCard>
        </Pressable>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  flex: { flex: 1 },
  heroCard: { padding: spacing.lg, gap: spacing.sm },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.goldHighlight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  goldBadgeText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black, letterSpacing: 0.4 },
  countPill: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.glowBorder,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  countText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  heroTitle: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left', marginTop: spacing.xs },
  heroDesc: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  ctaRow: { flexDirection: 'row', marginTop: spacing.sm },
  grid: { flexDirection: 'row', gap: spacing.md },
  gridItem: { flex: 1 },
  toolCard: { padding: spacing.md, gap: spacing.sm, minHeight: 150 },
  toolIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  toolTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  toolDesc: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18, textAlign: 'left' },
  bracketCard: { padding: spacing.lg, gap: spacing.md },
  bracketHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  bracketTitleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  trophyBadge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  bracketTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  bracketSub: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  livePill: {
    backgroundColor: colors.successMuted,
    borderColor: colors.success,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  liveText: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  bracketPreview: { borderRadius: radius.md, overflow: 'hidden' },
  matchBox: {
    backgroundColor: 'rgba(9,9,15,0.72)',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  teamName: { flex: 1, color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, letterSpacing: 0.6, textAlign: 'left' },
  scoreGold: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  scoreMuted: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
`,
);

// ---------------------------------------------------------------------------
// 7. Register Tournament Routes in Root Stack Layout
// ---------------------------------------------------------------------------
const layoutPath = join(mobile, 'src', 'app', '_layout.tsx');
if (existsSync(layoutPath)) {
  const layoutText = readFileSync(layoutPath, 'utf8');
  if (!layoutText.includes('name="tournaments/index"')) {
    const updated = layoutText.replace(
      '<Stack.Screen name="draft" options={{ animation: \'slide_from_right\' }} />',
      `<Stack.Screen name="draft" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="tournaments/index" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="tournaments/[id]" options={{ animation: 'slide_from_right' }} />`,
    );
    writeFileSync(layoutPath, updated, 'utf8');
    console.log('[ok] apps/mobile/src/app/_layout.tsx updated');
  }
}

console.log('\n=== Running Mobile Unit Tests & Typecheck ===');
execSync('npm --prefix apps/mobile test', { stdio: 'inherit' });
execSync('npm --prefix apps/mobile run typecheck', { stdio: 'inherit' });
console.log('\nALL DONE! MOBA PRO Mobile Tournaments & Bracket screens are ready.');