import AsyncStorage from '@react-native-async-storage/async-storage';

import { getSupabaseClient } from '@/lib/supabase';

export const SEASON_VERIFICATION_DAYS = 90;
const LOCAL_CACHE_KEY = 'moba_pro_player_verification_v1';

export type VerificationStatus = 'unverified' | 'pending' | 'approved' | 'rejected' | 'expired';

export interface PlayerVerificationRecord {
  id?: string;
  mlbbPlayerId: string;
  mlbbServerId: string;
  totalMatches: number;
  preferredRoles: string[];
  favoriteHeroIds: string[];
  screenshotUrl: string;
  status: VerificationStatus;
  verifiedAt?: string | null;
  expiresAt?: string | null;
  reviewerNotes?: string | null;
  updatedAt: string;
}

export interface VerificationSummary {
  record: PlayerVerificationRecord | null;
  effectiveStatus: VerificationStatus;
  daysRemaining: number;
  needsSeasonalRenewal: boolean;
}

/** Computes effective status and remaining days against the 90-day seasonal expiry rule. */
export function evaluateSeasonalVerification(
  record: PlayerVerificationRecord | null,
  nowMs: number = Date.now(),
): VerificationSummary {
  if (!record) {
    return { record: null, effectiveStatus: 'unverified', daysRemaining: 0, needsSeasonalRenewal: false };
  }
  if (record.status !== 'approved' || !record.expiresAt) {
    return {
      record,
      effectiveStatus: record.status,
      daysRemaining: 0,
      needsSeasonalRenewal: record.status === 'expired',
    };
  }
  const expiresMs = new Date(record.expiresAt).getTime();
  const diffDays = Math.ceil((expiresMs - nowMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return {
      record: { ...record, status: 'expired' },
      effectiveStatus: 'expired',
      daysRemaining: 0,
      needsSeasonalRenewal: true,
    };
  }
  return {
    record,
    effectiveStatus: 'approved',
    daysRemaining: diffDays,
    needsSeasonalRenewal: diffDays <= 10,
  };
}

/** Loads latest verification from Supabase (online) with instant fallback to local cache (offline). */
export async function fetchPlayerVerification(userId: string | null): Promise<VerificationSummary> {
  const supabase = getSupabaseClient();
  if (supabase && userId) {
    const { data } = await supabase
      .from('player_verifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      const record: PlayerVerificationRecord = {
        id: String(data.id),
        mlbbPlayerId: String(data.mlbb_player_id),
        mlbbServerId: String(data.mlbb_server_id),
        totalMatches: Number(data.total_matches ?? 0),
        preferredRoles: Array.isArray(data.preferred_roles) ? data.preferred_roles : [],
        favoriteHeroIds: Array.isArray(data.favorite_hero_ids) ? data.favorite_hero_ids : [],
        screenshotUrl: String(data.screenshot_url ?? ''),
        status: (data.status as VerificationStatus) ?? 'pending',
        verifiedAt: data.verified_at ?? null,
        expiresAt: data.expires_at ?? null,
        reviewerNotes: data.reviewer_notes ?? null,
        updatedAt: String(data.updated_at ?? new Date().toISOString()),
      };
      await AsyncStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(record)).catch(() => {});
      return evaluateSeasonalVerification(record);
    }
  }

  try {
    const cached = await AsyncStorage.getItem(LOCAL_CACHE_KEY);
    if (cached) {
      return evaluateSeasonalVerification(JSON.parse(cached) as PlayerVerificationRecord);
    }
  } catch {
    // ignore corrupt cache
  }
  return evaluateSeasonalVerification(null);
}

export interface SubmitVerificationInput {
  userId: string | null;
  mlbbPlayerId: string;
  mlbbServerId: string;
  totalMatches: number;
  preferredRoles: string[];
  favoriteHeroIds: string[];
  screenshotUrl: string;
}

/** Submits a seasonal verification request (online to Supabase, plus local cache for instant UI). */
export async function submitPlayerVerification(input: SubmitVerificationInput): Promise<VerificationSummary> {
  const nowIso = new Date().toISOString();
  const localRecord: PlayerVerificationRecord = {
    mlbbPlayerId: input.mlbbPlayerId.trim(),
    mlbbServerId: input.mlbbServerId.trim(),
    totalMatches: Math.max(0, Math.floor(input.totalMatches)),
    preferredRoles: input.preferredRoles,
    favoriteHeroIds: input.favoriteHeroIds,
    screenshotUrl: input.screenshotUrl.trim(),
    status: 'pending',
    updatedAt: nowIso,
  };

  const supabase = getSupabaseClient();
  if (supabase && input.userId) {
    const { data, error } = await supabase
      .from('player_verifications')
      .insert({
        user_id: input.userId,
        mlbb_player_id: localRecord.mlbbPlayerId,
        mlbb_server_id: localRecord.mlbbServerId,
        total_matches: localRecord.totalMatches,
        preferred_roles: localRecord.preferredRoles,
        favorite_hero_ids: localRecord.favoriteHeroIds,
        screenshot_url: localRecord.screenshotUrl,
        status: 'pending',
      })
      .select('id')
      .single();

    if (error) throw new Error(error.message);
    if (data?.id) localRecord.id = String(data.id);
  }

  await AsyncStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(localRecord)).catch(() => {});
  return evaluateSeasonalVerification(localRecord);
}
