import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Localized } from '@/lib/forms';

import { USERS_PAGE_SIZE, userActionError, type UserActionError, type UserFilter } from './domain/users';

export type UsersResult<T> = { ok: true; data: T } | { ok: false; error: UserActionError };
const ok = <T>(data: T): UsersResult<T> => ({ ok: true, data });
const fail = <T = never>(error: UserActionError): UsersResult<T> => ({ ok: false, error });

export interface UserListRow {
  user_id: string;
  player_number: number;
  display_name: string;
  email: string | null;
  country_code: string;
  created_at: string;
  last_sign_in_at: string | null;
  coins: number;
  xp: number;
  level: number;
  is_verified: boolean;
  suspended: boolean;
  is_admin: boolean;
  total_count: number;
}

export interface UserStats {
  total_users: number;
  new_today: number;
  new_7d: number;
  new_30d: number;
  active_7d: number;
  suspended: number;
  verified: number;
  admins: number;
  coins_in_wallets: number;
  xp_total: number;
  coins_gifted_30d: number;
  cosmetics_owned: number;
  tournament_registrations: number;
  signups_by_day: { day: string; signups: number }[];
}

export interface UserFile {
  profile: {
    id: string;
    player_number: number;
    display_name: string;
    country_code: string;
    preferred_locale: string;
    avatar_url: string | null;
    created_at: string;
    email: string | null;
    last_sign_in_at: string | null;
    suspended: boolean;
    suspended_at: string | null;
    suspended_until: string | null;
    suspension_reason: string | null;
    admin_role: string | null;
  };
  wallet: { coins: number; xp: number; level: number };
  streak: { current: number; longest: number; last_check_in: string | null } | null;
  game_accounts: { mlbb_user_id: string; server_id: string; in_game_name: string | null; is_verified: boolean; is_primary: boolean }[];
  transactions: {
    id: number;
    kind: string;
    coins_delta: number;
    xp_delta: number;
    coins_balance_after: number;
    xp_balance_after: number;
    note: string | null;
    created_at: string;
    by_admin: boolean;
  }[];
  cosmetics: {
    id: string;
    slug: string;
    type: string;
    name_ar: string;
    name_en: string;
    rarity: string;
    source: string;
    is_equipped: boolean;
    acquired_at: string;
  }[];
  achievements: { id: string; slug: string; title: Localized; earned_at: string; source_ref: string | null }[];
  counts: { followers: number; following: number; tournaments: number; builds: number; support_tickets: number };
  history: {
    id: number;
    action: string;
    table_name: string;
    new_data: Record<string, unknown> | null;
    created_at: string;
    actor_name: string | null;
  }[];
}

export interface CatalogOption {
  id: string;
  label: string;
  hint: string;
}

export interface UserCatalogs {
  cosmetics: (CatalogOption & { nameAr: string; nameEn: string })[];
  achievements: (CatalogOption & { titleAr: string; titleEn: string })[];
}

export async function searchUsers(
  db: SupabaseClient,
  query: string,
  filter: UserFilter,
  page: number,
): Promise<UsersResult<{ rows: UserListRow[]; total: number }>> {
  const { data, error } = await db.rpc('admin_search_users', {
    p_query: query || null,
    p_filter: filter,
    p_limit: USERS_PAGE_SIZE,
    p_offset: (page - 1) * USERS_PAGE_SIZE,
  });
  if (error) return fail(userActionError(error));
  const rows = ((data ?? []) as UserListRow[]).map((r) => ({ ...r, total_count: Number(r.total_count) }));
  return ok({ rows, total: rows[0]?.total_count ?? 0 });
}

export async function loadUserStats(db: SupabaseClient): Promise<UsersResult<UserStats>> {
  const { data, error } = await db.rpc('admin_user_stats');
  if (error) return fail(userActionError(error));
  return ok(data as UserStats);
}

export async function loadUserFile(db: SupabaseClient, userId: string): Promise<UsersResult<UserFile>> {
  const { data, error } = await db.rpc('admin_user_detail', { p_user_id: userId });
  if (error) return fail(userActionError(error));
  if (!data) return fail('not_found');
  return ok(data as UserFile);
}

/** Cosmetics and achievements an admin can gift (active, not deleted). */
export async function loadGiftCatalogs(db: SupabaseClient): Promise<UsersResult<UserCatalogs>> {
  const [cRes, aRes] = await Promise.all([
    db
      .from('cosmetic_items')
      .select('id,slug,type,name_ar,name_en,rarity,price_coins,price_egp')
      .is('deleted_at', null)
      .order('sort_order', { ascending: true }),
    db.from('achievements').select('id,slug,title,coins_reward,xp_reward').eq('is_active', true).order('sort_order', { ascending: true }),
  ]);
  if (cRes.error) return fail(userActionError(cRes.error));
  if (aRes.error) return fail(userActionError(aRes.error));
  type C = { id: string; slug: string; type: string; name_ar: string; name_en: string; rarity: string; price_coins: number | null; price_egp: number | null };
  type A = { id: string; slug: string; title: Localized; coins_reward: number; xp_reward: number };
  return ok({
    cosmetics: ((cRes.data ?? []) as C[]).map((c) => ({
      id: c.id,
      label: `${c.name_ar} · ${c.name_en}`,
      hint: `${c.type} · ${c.rarity}${c.price_coins != null ? ` · ${c.price_coins} Coins` : ''}${c.price_egp != null ? ` · ${c.price_egp} EGP` : ''}`,
      nameAr: c.name_ar,
      nameEn: c.name_en,
    })),
    achievements: ((aRes.data ?? []) as A[]).map((a) => ({
      id: a.id,
      label: `${a.title.ar} · ${a.title.en}`,
      hint: `${a.coins_reward} Coins · ${a.xp_reward} XP`,
      titleAr: a.title.ar,
      titleEn: a.title.en,
    })),
  });
}

export async function adjustWallet(
  db: SupabaseClient,
  userId: string,
  coins: number,
  xp: number,
  reason: string,
  key: string,
): Promise<UsersResult<{ coinsDelta: number; xpDelta: number }>> {
  const { data, error } = await db.rpc('admin_adjust_wallet', {
    p_user_id: userId,
    p_coins: coins,
    p_xp: xp,
    p_reason: reason,
    p_idempotency_key: key,
  });
  if (error) return fail(userActionError(error));
  const row = data as { coins_delta: number; xp_delta: number };
  return ok({ coinsDelta: row.coins_delta, xpDelta: row.xp_delta });
}

export async function grantCosmetic(db: SupabaseClient, userId: string, cosmeticId: string, reason: string): Promise<UsersResult<boolean>> {
  const { data, error } = await db.rpc('admin_grant_cosmetic', { p_user_id: userId, p_cosmetic_id: cosmeticId, p_reason: reason });
  return error ? fail(userActionError(error)) : ok(data === true);
}

export async function revokeCosmetic(db: SupabaseClient, userId: string, cosmeticId: string, reason: string): Promise<UsersResult<boolean>> {
  const { data, error } = await db.rpc('admin_revoke_cosmetic', { p_user_id: userId, p_cosmetic_id: cosmeticId, p_reason: reason });
  return error ? fail(userActionError(error)) : ok(data === true);
}

export async function awardAchievement(db: SupabaseClient, userId: string, achievementId: string, reason: string): Promise<UsersResult<boolean>> {
  const { data, error } = await db.rpc('admin_award_achievement', { p_user_id: userId, p_achievement_id: achievementId, p_reason: reason });
  return error ? fail(userActionError(error)) : ok(data === true);
}

export async function updateProfile(
  db: SupabaseClient,
  userId: string,
  input: { displayName: string; countryCode: string; clearAvatar: boolean; reason: string },
): Promise<UsersResult<void>> {
  const { error } = await db.rpc('admin_update_profile', {
    p_user_id: userId,
    p_display_name: input.displayName,
    p_country_code: input.countryCode,
    p_clear_avatar: input.clearAvatar,
    p_reason: input.reason,
  });
  return error ? fail(userActionError(error)) : ok(undefined);
}

export async function grantPro(db: SupabaseClient, userId: string, days: number, reason: string): Promise<UsersResult<void>> {
  const { error } = await db.rpc('admin_grant_pro', { p_user_id: userId, p_days: days, p_reason: reason });
  return error ? fail(userActionError(error)) : ok(undefined);
}

export interface PostingMute {
  muted_until: string;
  reason: string;
}

/** The active mute, if any. A read failure shows as none: the form below still works. */
export async function getPostingMute(db: SupabaseClient, userId: string): Promise<PostingMute | null> {
  const { data } = await db.from('posting_mutes').select('muted_until, reason').eq('user_id', userId).gt('muted_until', new Date().toISOString()).maybeSingle();
  return (data as PostingMute | null) ?? null;
}

export async function setPostingMute(db: SupabaseClient, userId: string, hours: number, reason: string): Promise<UsersResult<void>> {
  const { error } = await db.rpc('admin_set_posting_mute', { p_user_id: userId, p_hours: hours, p_reason: reason });
  return error ? fail(userActionError(error)) : ok(undefined);
}

export async function setSuspension(
  db: SupabaseClient,
  userId: string,
  input: { suspend: boolean; days: number | null; reason: string },
): Promise<UsersResult<void>> {
  const { error } = await db.rpc('admin_set_suspension', {
    p_user_id: userId,
    p_suspend: input.suspend,
    p_reason: input.reason,
    p_days: input.days,
  });
  return error ? fail(userActionError(error)) : ok(undefined);
}
