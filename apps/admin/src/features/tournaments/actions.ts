'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  TOURNAMENT_STATUSES,
  validateBestOfScore,
  validateTournamentInput,
  type TournamentStatus,
} from './domain/tournaments';
import { parseRewards, parseSponsor } from './domain/rewards';
import { notifyPlayers } from '@/features/notifications/dispatcher';
import { matchResolvedPayload, tournamentBracketReadyPayload, tournamentRewardPayload } from '@/features/notifications/domain/notifications';
import {
  payRewards,
  rpcVoid,
  setSponsor,
  addReferee,
  createTournament,
  removeReferee,
  finalizeStaleReportsRpc,
  generateBracketRpc,
  resolveMatchRpc,
  setTournamentStatus,
} from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function go(params: Record<string, string>): never {
  const qs = new URLSearchParams(params);
  redirect(`/tournaments?${qs.toString()}`);
}

export async function createTournamentAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const parsed = validateTournamentInput({
    slug: String(fd.get('slug') ?? ''),
    titleAr: String(fd.get('title_ar') ?? ''),
    titleEn: String(fd.get('title_en') ?? ''),
    descriptionAr: String(fd.get('description_ar') ?? ''),
    descriptionEn: String(fd.get('description_en') ?? ''),
    prizePoolAr: String(fd.get('prize_ar') ?? ''),
    prizePoolEn: String(fd.get('prize_en') ?? ''),
    teamSize: Number(fd.get('team_size') ?? 5),
    maxParticipants: Number(fd.get('max_participants') ?? 16),
    bestOf: Number(fd.get('best_of') ?? 3),
    entryFeeEgp: Number(fd.get('entry_fee_egp') ?? 0),
    registrationOpensAt: String(fd.get('registration_opens_at') ?? ''),
    registrationClosesAt: String(fd.get('registration_closes_at') ?? ''),
    startsAt: String(fd.get('starts_at') ?? ''),
    format: String(fd.get('format') ?? '') === 'groups_playoffs' ? 'groups_playoffs' : 'single_elimination',
    groupCount: Number(fd.get('group_count') ?? 2),
    advancePerGroup: Number(fd.get('advance_per_group') ?? 2),
  });
  if (!parsed.ok) go({ error: parsed.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await createTournament(db, parsed.data, user.id);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/tournaments');
  go({ notice: 'created' });
}

export async function updateTournamentStatusAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const status = String(fd.get('status') ?? '') as TournamentStatus;
  if (!UUID.test(id) || !(TOURNAMENT_STATUSES as readonly string[]).includes(status)) {
    go({ error: 'invalid_request' });
  }
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await setTournamentStatus(db, id, status);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/tournaments');
  go({ notice: 'status_updated' });
}

export async function generateBracketAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_request' });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await generateBracketRpc(db, id);
  if (!res.ok) go({ error: res.error });

  const [tRes, rRes] = await Promise.all([
    db.from('tournaments').select('title').eq('id', id).maybeSingle(),
    db.from('tournament_registrations').select('user_id').eq('tournament_id', id).eq('status', 'registered'),
  ]);
  const tourUsers = ((rRes.data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  const tourTitle = (tRes.data?.title ?? {}) as { ar?: string; en?: string };
  await notifyPlayers(db, tourUsers, tournamentBracketReadyPayload(id, tourTitle.ar ?? 'البطولة', tourTitle.en ?? 'Tournament'));
  revalidatePath('/tournaments');
  go({ notice: 'bracket_generated' });
}

export async function resolveMatchAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const matchId = String(fd.get('match_id') ?? '');
  const side = String(fd.get('winner_side') ?? '') as 'a' | 'b';
  const participantA = String(fd.get('participant_a') ?? '');
  const participantB = String(fd.get('participant_b') ?? '');
  const bestOf = Number(fd.get('best_of') ?? 1);
  const scoreA = Number(fd.get('score_a') ?? 0);
  const scoreB = Number(fd.get('score_b') ?? 0);
  const note = String(fd.get('note') ?? '').trim().slice(0, 500) || null;

  const winnerId = side === 'a' ? participantA : side === 'b' ? participantB : '';
  if (!UUID.test(matchId) || !UUID.test(winnerId)) go({ error: 'invalid_match' });
  if (!validateBestOfScore(bestOf, side, scoreA, scoreB)) go({ error: 'invalid_score' });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await resolveMatchRpc(db, matchId, winnerId, scoreA, scoreB, note);
  if (!res.ok) go({ error: res.error });

  const [mRes, rRes] = await Promise.all([
    db.from('tournament_matches').select('tournament_id').eq('id', matchId).maybeSingle(),
    db.from('tournament_registrations').select('user_id').in('id', [participantA, participantB]),
  ]);
  const matchUsers = ((rRes.data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  await notifyPlayers(db, matchUsers, matchResolvedPayload(mRes.data?.tournament_id ? String(mRes.data.tournament_id) : '', scoreA, scoreB));
  revalidatePath('/tournaments');
  go({ notice: 'match_resolved' });
}

export async function finalizeStaleReportsAction(): Promise<void> {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await finalizeStaleReportsRpc(db, 24);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/tournaments');
  go({ notice: 'stale_finalized' });
}
export async function addRefereeAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const tournamentId = String(fd.get('tournament_id') ?? '');
  const playerNumber = Number(String(fd.get('player_number') ?? '').replace(/^#/, ''));
  if (!UUID.test(tournamentId) || !Number.isInteger(playerNumber) || playerNumber <= 0) go({ error: 'invalid_player_number' });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await addReferee(db, tournamentId, playerNumber, user.id);
  if (!res.ok) go({ error: res.error });
  revalidatePath('/tournaments');
  go({ notice: 'referee_added' });
}

export async function removeRefereeAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const tournamentId = String(fd.get('tournament_id') ?? '');
  const userId = String(fd.get('user_id') ?? '');
  if (!UUID.test(tournamentId) || !UUID.test(userId)) go({ error: 'invalid_match' });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await removeReferee(db, tournamentId, userId);
  if (!res.ok) go({ error: res.error });
  revalidatePath('/tournaments');
  go({ notice: 'referee_removed' });
}

export async function generateGroupsAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_request' });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await rpcVoid(db, 'generate_group_stage', { p_tournament_id: id });
  if (!res.ok) go({ error: res.error });
  const [tRes, rRes] = await Promise.all([
    db.from('tournaments').select('title').eq('id', id).maybeSingle(),
    db.from('tournament_registrations').select('user_id').eq('tournament_id', id).eq('status', 'registered'),
  ]);
  const tourTitle = (tRes.data?.title ?? {}) as { ar?: string; en?: string };
  await notifyPlayers(db, ((rRes.data ?? []) as { user_id: string }[]).map((r) => r.user_id), tournamentBracketReadyPayload(id, tourTitle.ar ?? 'البطولة', tourTitle.en ?? 'Tournament'));
  revalidatePath('/tournaments');
  go({ notice: 'groups_generated' });
}

export async function generatePlayoffsAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const force = String(fd.get('force') ?? '') === 'on';
  if (!UUID.test(id)) go({ error: 'invalid_request' });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await rpcVoid(db, 'generate_playoffs', { p_tournament_id: id, p_force: force });
  if (!res.ok) go({ error: res.error === 'conflict' ? 'groups_open' : res.error });
  revalidatePath('/tournaments');
  go({ notice: 'playoffs_generated' });
}

export async function setMatchTimeAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('match_id') ?? '');
  const at = String(fd.get('at') ?? '');
  const ms = Date.parse(at);
  if (!UUID.test(id) || !Number.isFinite(ms)) go({ error: 'invalid_request' });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  // datetime-local has no zone: treat it as Cairo time (with Egypt's summer time when it applies).
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', timeZoneName: 'shortOffset' }).formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+2';
  const hours = Number(zone.replace('GMT', '') || '0');
  const iso = `${at.length === 16 ? `${at}:00` : at}${hours >= 0 ? '+' : '-'}${String(Math.abs(hours)).padStart(2, '0')}:00`;
  const res = await rpcVoid(db, 'admin_set_match_time', { p_match_id: id, p_at: iso });
  if (!res.ok) go({ error: res.error });
  revalidatePath('/tournaments');
  go({ notice: 'match_scheduled' });
}

export async function saveRewardsAction(fd: FormData): Promise<void> {
  const { role } = await requireAdmin();
  if (role !== 'super_admin') go({ error: 'forbidden' });
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_request' });
  const parsed = parseRewards((name) => String(fd.get(name) ?? ''));
  if (!parsed.ok) go({ error: parsed.error });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await rpcVoid(db, 'admin_set_tournament_rewards', { p_tournament_id: id, p_rewards: parsed.data });
  if (!res.ok) go({ error: res.error });
  revalidatePath('/tournaments');
  go({ notice: 'rewards_saved' });
}

export async function saveSponsorAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_request' });
  const parsed = parseSponsor({ name: String(fd.get('sponsor_name') ?? ''), logoUrl: String(fd.get('sponsor_logo_url') ?? ''), url: String(fd.get('sponsor_url') ?? '') });
  if (!parsed.ok) go({ error: parsed.error });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await setSponsor(db, id, parsed.data);
  if (!res.ok) go({ error: res.error });
  revalidatePath('/tournaments');
  go({ notice: 'sponsor_saved' });
}

export async function payRewardsAction(fd: FormData): Promise<void> {
  const { role } = await requireAdmin();
  if (role !== 'super_admin') go({ error: 'forbidden' });
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_request' });
  if (fd.get('confirm') !== 'on') go({ error: 'confirm_needed' });
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await payRewards(db, id);
  if (!res.ok) go({ error: res.error });
  const { data } = await db.from('tournaments').select('title').eq('id', id).maybeSingle();
  const title = (data?.title ?? {}) as { ar?: string; en?: string };
  for (const place of new Set(res.data.map((p) => p.place))) {
    const winners = res.data.filter((p) => p.place === place);
    const first = winners[0];
    if (first) await notifyPlayers(db, winners.map((p) => p.user_id), tournamentRewardPayload(id, title.ar ?? 'البطولة', title.en ?? 'Tournament', first));
  }
  revalidatePath('/tournaments');
  go({ notice: 'rewards_paid' });
}
