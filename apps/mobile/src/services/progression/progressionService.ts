import type { Achievement, AchievementCategory, LeaderboardEntry, LocalizedText, PlayerCard, Streak } from '@/domain/progression/rules';
import {
  detailsRow,
  parsePlayerProfile,
  parseProfileDetails,
  type PlayerProfileExtras,
  type ProfileDetails,
} from '@/domain/progression/profileExtras';
import { getSupabaseClient } from '@/lib/supabase';

/** Player ID, achievements, streaks, follows and leaderboards (server functions of migration 018). */

export class ProgressionError extends Error {
  constructor(readonly code: 'offline' | 'signed_out' | 'not_found' | 'unknown', message?: string) {
    super(message ?? code);
    this.name = 'ProgressionError';
  }
}

function client() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new ProgressionError('offline');
  return supabase;
}

function fail(error: { message?: string } | null): never {
  const message = error?.message ?? '';
  if (/sign in required|jwt/i.test(message)) throw new ProgressionError('signed_out', message);
  if (/fetch|network/i.test(message)) throw new ProgressionError('offline', message);
  throw new ProgressionError('unknown', message);
}

function localized(raw: unknown): LocalizedText {
  const o = (raw ?? {}) as Record<string, unknown>;
  const ar = typeof o.ar === 'string' ? o.ar : '';
  const en = typeof o.en === 'string' ? o.en : '';
  return { ar: ar || en, en: en || ar };
}

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);

function toCard(r: Row): PlayerCard {
  return {
    playerNumber: num(r.player_number),
    displayName: String(r.display_name ?? ''),
    countryCode: String(r.country_code ?? 'EG'),
    level: num(r.level) || 1,
    xp: num(r.xp),
    achievements: num(r.achievements),
    tournamentsPlayed: num(r.tournaments_played),
    tournamentsWon: num(r.tournaments_won),
    followers: num(r.followers),
    following: num(r.following),
    currentStreak: num(r.current_streak),
    memberSince: String(r.member_since ?? ''),
  };
}

export async function getMyPlayerNumber(userId: string): Promise<number | null> {
  const { data, error } = await client().from('profiles').select('player_number').eq('id', userId).maybeSingle();
  if (error) fail(error);
  return data?.player_number ? Number(data.player_number) : null;
}

export async function getPlayerCard(playerNumber: number): Promise<PlayerCard> {
  const { data, error } = await client().rpc('get_player_card', { p_player_number: playerNumber });
  if (error) fail(error);
  const row = (Array.isArray(data) ? data[0] : data) as Row | undefined;
  if (!row) throw new ProgressionError('not_found');
  return toCard(row);
}

export async function getXpLeaderboard(limit = 50): Promise<LeaderboardEntry[]> {
  const { data, error } = await client().rpc('get_xp_leaderboard', { p_limit: limit });
  if (error) fail(error);
  return ((data ?? []) as Row[]).map((r) => ({
    rank: num(r.rank),
    playerNumber: num(r.player_number),
    displayName: String(r.display_name ?? ''),
    countryCode: String(r.country_code ?? 'EG'),
    level: num(r.level) || 1,
    xp: num(r.xp),
    avatarPath: typeof r.avatar_path === 'string' ? r.avatar_path : null,
  }));
}

export async function listAchievements(userId: string | null): Promise<Achievement[]> {
  const supabase = client();
  const [catalogue, earned] = await Promise.all([
    supabase.from('achievements').select('id, slug, title, description, category, coins_reward, xp_reward, sort_order').order('sort_order'),
    userId
      ? supabase.from('user_achievements').select('achievement_id, earned_at').eq('user_id', userId)
      : Promise.resolve({ data: [] as Row[], error: null }),
  ]);
  if (catalogue.error) fail(catalogue.error);
  if (earned.error) fail(earned.error);
  const earnedAt = new Map(((earned.data ?? []) as Row[]).map((r) => [String(r.achievement_id), String(r.earned_at)]));
  return ((catalogue.data ?? []) as Row[]).map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    title: localized(r.title),
    description: r.description ? localized(r.description) : null,
    category: String(r.category ?? 'general') as AchievementCategory,
    coinsReward: num(r.coins_reward),
    xpReward: num(r.xp_reward),
    sortOrder: num(r.sort_order),
    earnedAt: earnedAt.get(String(r.id)) ?? null,
  }));
}

/** Counts today's visit (Cairo day). Safe to call on every app open: the server counts once a day. */
export async function dailyCheckIn(): Promise<Streak> {
  const { data, error } = await client().rpc('daily_check_in');
  if (error) fail(error);
  const r = (Array.isArray(data) ? data[0] : data) as Row | undefined;
  return { currentStreak: num(r?.current_streak), longestStreak: num(r?.longest_streak), lastCheckIn: r?.last_check_in ? String(r.last_check_in) : null };
}

/** Whether the signed-in player follows this player number (migration 019). */
export async function getFollowState(playerNumber: number): Promise<boolean> {
  const { data, error } = await client().rpc('get_follow_state', { p_player_number: playerNumber });
  if (error) fail(error);
  return data === true;
}

/** Follows or unfollows by player number; returns the player's follower count after the change. */
export async function setFollow(playerNumber: number, follow: boolean): Promise<number> {
  const { data, error } = await client().rpc('set_follow', { p_player_number: playerNumber, p_follow: follow });
  if (error) {
    if (/player not found/i.test(error.message)) throw new ProgressionError('not_found', error.message);
    fail(error);
  }
  return num(data);
}

/** Public profile extras for a card the caller may see (migration 026); null when hidden. */
export async function getPlayerProfile(playerNumber: number): Promise<PlayerProfileExtras | null> {
  const { data, error } = await client().rpc('get_player_profile', { p_player_number: playerNumber });
  if (error) fail(error);
  return parsePlayerProfile(data);
}

export async function getMyProfileDetails(userId: string): Promise<ProfileDetails> {
  const { data, error } = await client()
    .from('profiles')
    .select('bio, in_game_rank, languages, play_times, showcased_achievement_ids')
    .eq('id', userId)
    .maybeSingle();
  if (error) fail(error);
  return parseProfileDetails(data as Row | null);
}

export async function saveMyProfileDetails(userId: string, details: ProfileDetails): Promise<void> {
  const { error } = await client().from('profiles').update(detailsRow(details)).eq('id', userId);
  if (error) fail(error);
}
