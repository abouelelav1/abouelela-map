import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  mapVerificationError,
  verificationScreenshotPath,
  type ShotInput,
  VERIFICATION_LIMITS,
  type VerificationInput,
  type VerificationSubmitError,
} from '@/domain/verification/verificationForm';
import { getSupabaseClient } from '@/lib/supabase';

/** Private bucket created by supabase/migrations/012_private_storage_buckets.sql. */
export const VERIFICATION_BUCKET = 'verification-screenshots';

export {
  evaluateSeasonalVerification,
  type PlayerVerificationRecord,
  type VerificationStatus,
  type VerificationSummary,
} from './seasonal';
import { evaluateSeasonalVerification, type PlayerVerificationRecord, type VerificationStatus, type VerificationSummary } from './seasonal';

/**
 * Cache keys are per account. A device-global key would leak one player's MLBB id, roles and
 * screenshot to the next account that signs in on the same phone (the fallback below returns the
 * cached record whenever the signed-in account has no row of its own).
 */
const LOCAL_CACHE_PREFIX = 'moba_pro_player_verification_v1_';
const localCacheKey = (userId: string) => `${LOCAL_CACHE_PREFIX}${userId}`;
/** Device-global key used by earlier builds; removed on first read so the old record does not linger. */
const LEGACY_CACHE_KEY = 'moba_pro_player_verification_v1';

/**
 * Loads the latest verification from Supabase, or the cached copy when the server cannot be reached.
 * Throws when neither is available: "could not check" must never be shown as "not verified".
 */
export async function fetchPlayerVerification(userId: string | null): Promise<VerificationSummary> {
  void AsyncStorage.removeItem(LEGACY_CACHE_KEY).catch(() => {});
  const supabase = getSupabaseClient();
  let failed = false;
  if (supabase && userId) {
    const { data, error } = await supabase
      .from('player_verifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    failed = Boolean(error);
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
      await AsyncStorage.setItem(localCacheKey(userId), JSON.stringify(record)).catch(() => {});
      return evaluateSeasonalVerification(record);
    }
  }

  try {
    const cached = userId ? await AsyncStorage.getItem(localCacheKey(userId)) : null;
    if (cached) {
      return evaluateSeasonalVerification(JSON.parse(cached) as PlayerVerificationRecord);
    }
  } catch {
    // ignore corrupt cache
  }
  if (failed) throw new Error('verification_unavailable');
  return evaluateSeasonalVerification(null);
}

export class VerificationSubmitFailure extends Error {
  constructor(readonly code: VerificationSubmitError) {
    super(code);
    this.name = 'VerificationSubmitFailure';
  }
}

export interface SubmitVerificationInput {
  userId: string | null;
  form: VerificationInput;
}

/**
 * Submits the verification request:
 *   1. uploads the three screenshots to the private bucket verification-screenshots/<uid>/…
 *   2. creates the pending request pointing at those objects (the database guard re-checks it).
 * Needs a connection and a signed-in player; nothing is pretended locally when that fails.
 */
export async function submitPlayerVerification(input: SubmitVerificationInput): Promise<VerificationSummary> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new VerificationSubmitFailure('offline');
  if (!input.userId) throw new VerificationSubmitFailure('signed_out');
  const { form } = input;

  const userId = input.userId;
  const upload = async (shot: ShotInput): Promise<string> => {
    let body: ArrayBuffer;
    try {
      body = await (await fetch(shot.uri)).arrayBuffer();
    } catch {
      throw new VerificationSubmitFailure('upload_failed');
    }
    if (body.byteLength > VERIFICATION_LIMITS.maxScreenshotBytes) throw new VerificationSubmitFailure('upload_failed');
    const path = verificationScreenshotPath(userId, shot.mimeType);
    const { error } = await supabase.storage
      .from(VERIFICATION_BUCKET)
      .upload(path, body, { contentType: shot.mimeType, upsert: false })
      .catch((e: unknown) => ({ data: null, error: e as { message?: string } }));
    if (error) throw new VerificationSubmitFailure(mapVerificationError(error as { message?: string }) === 'offline' ? 'offline' : 'upload_failed');
    return path;
  };
  // One after the other: three pictures at once often fail on a weak connection.
  const profile = await upload(form.shots.profile);
  const rank = await upload(form.shots.rank);
  const heroes = await upload(form.shots.heroes);

  const { data, error } = await supabase
    .from('player_verifications')
    .insert({
      user_id: input.userId,
      mlbb_player_id: form.mlbbPlayerId,
      mlbb_server_id: form.mlbbServerId,
      total_matches: form.totalMatches,
      preferred_roles: form.roles,
      favorite_hero_ids: form.heroIds,
      screenshot_url: profile,
      screenshot_rank_url: rank,
      screenshot_heroes_url: heroes,
    })
    .select('*')
    .single();
  if (error) throw new VerificationSubmitFailure(mapVerificationError(error));

  const record: PlayerVerificationRecord = {
    id: String(data.id),
    mlbbPlayerId: String(data.mlbb_player_id),
    mlbbServerId: String(data.mlbb_server_id),
    totalMatches: Number(data.total_matches ?? 0),
    preferredRoles: Array.isArray(data.preferred_roles) ? data.preferred_roles : [],
    favoriteHeroIds: Array.isArray(data.favorite_hero_ids) ? data.favorite_hero_ids : [],
    screenshotUrl: String(data.screenshot_url ?? profile),
    status: (data.status as VerificationStatus) ?? 'pending',
    verifiedAt: data.verified_at ?? null,
    expiresAt: data.expires_at ?? null,
    reviewerNotes: data.reviewer_notes ?? null,
    updatedAt: String(data.updated_at ?? new Date().toISOString()),
  };
  await AsyncStorage.setItem(localCacheKey(input.userId), JSON.stringify(record)).catch(() => {});
  return evaluateSeasonalVerification(record);
}
