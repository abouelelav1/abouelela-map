'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { notifyPlayer } from '@/features/notifications/dispatcher';
import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  achievementGiftPayload,
  cosmeticGiftsPayload,
  isIdempotencyKey,
  isUuid,
  parseGiftIds,
  suspensionPayload,
  validateProfileEdit,
  validateReason,
  validateSuspension,
  validateWalletAdjust,
  walletGiftPayload,
} from './domain/users';
import { adjustWallet, awardAchievement, grantCosmetics, revokeCosmetic, grantPro, setPostingMute, setSuspension, updateProfile } from './repository';

function go(userId: string, params: Record<string, string>): never {
  redirect(`/users/${userId}?${new URLSearchParams(params).toString()}`);
}

async function database() {
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  return db;
}

/** Common start of every action: admin session, a valid target id, and the "notify" checkbox. */
async function begin(fd: FormData) {
  await requireAdmin();
  const userId = String(fd.get('user_id') ?? '');
  if (!isUuid(userId)) redirect('/users?error=invalid');
  return { userId, notify: fd.get('notify') === 'on', db: await database() };
}

function done(userId: string, notice: string): never {
  revalidatePath(`/users/${userId}`);
  revalidatePath('/users');
  go(userId, { notice });
}

export async function adjustWalletAction(fd: FormData): Promise<void> {
  const { userId, notify, db } = await begin(fd);
  const parsed = validateWalletAdjust({
    direction: String(fd.get('direction') ?? 'add'),
    coins: fd.get('coins'),
    xp: fd.get('xp'),
    reason: fd.get('reason'),
  });
  if (!parsed.ok) go(userId, { error: parsed.error });
  const key = fd.get('idempotency_key');
  if (!isIdempotencyKey(key)) go(userId, { error: 'invalid' });

  const res = await adjustWallet(db, userId, parsed.data.coins, parsed.data.xp, parsed.data.reason, key);
  if (!res.ok) go(userId, { error: res.error });
  if (notify) {
    const payload = walletGiftPayload(res.data.coinsDelta, res.data.xpDelta);
    if (payload) await notifyPlayer(db, userId, payload);
  }
  done(userId, parsed.data.coins < 0 || parsed.data.xp < 0 ? 'wallet_deducted' : 'wallet_added');
}

export async function grantCosmeticsAction(fd: FormData): Promise<void> {
  const { userId, notify, db } = await begin(fd);
  const ids = parseGiftIds(fd.getAll('cosmetic_ids'));
  if (!ids) go(userId, { error: 'bad_item' });
  const reason = validateReason(fd.get('reason'));
  if (!reason.ok) go(userId, { error: reason.error });

  const res = await grantCosmetics(db, userId, ids, reason.data);
  if (!res.ok) go(userId, { error: res.error });
  if (res.data.length === 0) go(userId, { notice: 'already_owned' });
  if (notify) {
    const { data } = await db.from('cosmetic_items').select('name_ar,name_en').in('id', res.data).order('sort_order');
    const message = cosmeticGiftsPayload((data ?? []) as { name_ar: string; name_en: string }[]);
    if (message) await notifyPlayer(db, userId, message);
  }
  done(userId, res.data.length > 1 ? 'cosmetics_granted' : 'cosmetic_granted');
}

export async function revokeCosmeticAction(fd: FormData): Promise<void> {
  const { userId, db } = await begin(fd);
  const cosmeticId = String(fd.get('cosmetic_id') ?? '');
  if (!isUuid(cosmeticId)) go(userId, { error: 'bad_item' });
  const reason = validateReason(fd.get('reason'));
  if (!reason.ok) go(userId, { error: reason.error });

  const res = await revokeCosmetic(db, userId, cosmeticId, reason.data);
  if (!res.ok) go(userId, { error: res.error });
  done(userId, res.data ? 'cosmetic_revoked' : 'nothing_changed');
}

export async function awardAchievementAction(fd: FormData): Promise<void> {
  const { userId, notify, db } = await begin(fd);
  const achievementId = String(fd.get('achievement_id') ?? '');
  if (!isUuid(achievementId)) go(userId, { error: 'bad_item' });
  const reason = validateReason(fd.get('reason'));
  if (!reason.ok) go(userId, { error: reason.error });

  const res = await awardAchievement(db, userId, achievementId, reason.data);
  if (!res.ok) go(userId, { error: res.error });
  if (!res.data) go(userId, { notice: 'already_earned' });
  if (notify) {
    const { data } = await db.from('achievements').select('title').eq('id', achievementId).maybeSingle();
    const title = (data as { title: { ar: string; en: string } } | null)?.title;
    if (title) await notifyPlayer(db, userId, achievementGiftPayload(title.ar, title.en));
  }
  done(userId, 'achievement_awarded');
}

export async function updateProfileAction(fd: FormData): Promise<void> {
  const { userId, db } = await begin(fd);
  const parsed = validateProfileEdit({
    displayName: fd.get('display_name'),
    countryCode: fd.get('country_code'),
    clearAvatar: fd.get('clear_avatar'),
    reason: fd.get('reason'),
  });
  if (!parsed.ok) go(userId, { error: parsed.error });
  const res = await updateProfile(db, userId, parsed.data);
  if (!res.ok) go(userId, { error: res.error });
  done(userId, 'profile_updated');
}

export async function grantProAction(fd: FormData): Promise<void> {
  const { userId, db } = await begin(fd);
  const days = Number(String(fd.get('days') ?? '').trim() || Number.NaN);
  const reason = String(fd.get('reason') ?? '').trim();
  if (!Number.isInteger(days) || days < 0 || days > 366) go(userId, { error: 'bad_pro_days' });
  if (reason.length < 3 || reason.length > 200) go(userId, { error: 'bad_reason' });
  const res = await grantPro(db, userId, days, reason);
  if (!res.ok) go(userId, { error: res.error });
  done(userId, days === 0 ? 'pro_removed' : 'pro_granted');
}

export async function setPostingMuteAction(fd: FormData): Promise<void> {
  const { userId, db } = await begin(fd);
  const hours = Number(String(fd.get('hours') ?? '').trim() || Number.NaN);
  if (!Number.isInteger(hours) || hours < 0 || hours > 2160) go(userId, { error: 'bad_hours' });
  const reason = validateReason(fd.get('reason'));
  if (!reason.ok) go(userId, { error: reason.error });
  const res = await setPostingMute(db, userId, hours, reason.data);
  if (!res.ok) go(userId, { error: res.error });
  done(userId, hours === 0 ? 'mute_removed' : 'muted');
}

export async function setSuspensionAction(fd: FormData): Promise<void> {
  const { userId, notify, db } = await begin(fd);
  const parsed = validateSuspension({
    suspend: String(fd.get('suspend') ?? ''),
    days: fd.get('days'),
    reason: fd.get('reason'),
  });
  if (!parsed.ok) go(userId, { error: parsed.error });
  const res = await setSuspension(db, userId, parsed.data);
  if (!res.ok) go(userId, { error: res.error });
  if (notify) await notifyPlayer(db, userId, suspensionPayload(parsed.data.suspend, parsed.data.days));
  done(userId, parsed.data.suspend ? 'suspended' : 'unsuspended');
}
