import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import {
  EXPIRING_WITHIN_DAYS,
  findAccountClashes,
  isStoragePath,
  toVerificationItem,
  VERIFICATION_PAGE_SIZE,
  type VerificationFilters,
  type VerificationItem,
  type VerificationRow,
} from './domain/verifications';

/** Private bucket from migration 012; files are opened through short-lived signed URLs. */
export const VERIFICATION_BUCKET = 'verification-screenshots';
const SIGNED_URL_SECONDS = 600;

export interface VerificationPage {
  items: VerificationItem[];
  total: number;
  pages: number;
  pendingCount: number;
  screenshots: Map<string, string>;
  names: Map<string, string>;
  heroNames: Map<string, Localized>;
  clashes: Set<string>;
}

export async function listVerifications(db: SupabaseClient, filters: VerificationFilters): Promise<Result<VerificationPage>> {
  const nowIso = new Date().toISOString();
  const soonIso = new Date(Date.now() + EXPIRING_WITHIN_DAYS * 86_400_000).toISOString();
  const from = (filters.page - 1) * VERIFICATION_PAGE_SIZE;

  let query = db.from('player_verifications').select('*', { count: 'exact' });
  switch (filters.tab) {
    case 'pending':
      query = query.eq('status', 'pending').order('created_at', { ascending: true });
      break;
    case 'approved':
      query = query.eq('status', 'approved').gt('expires_at', nowIso).order('expires_at', { ascending: true });
      break;
    case 'expiring':
      query = query.eq('status', 'approved').gt('expires_at', nowIso).lte('expires_at', soonIso).order('expires_at', { ascending: true });
      break;
    case 'rejected':
      query = query.eq('status', 'rejected').order('reviewed_at', { ascending: false });
      break;
    case 'expired':
      query = query.or(`status.eq.expired,and(status.eq.approved,expires_at.lte.${nowIso})`).order('expires_at', { ascending: false });
      break;
  }
  if (filters.q) query = query.or(`mlbb_player_id.eq.${filters.q},mlbb_server_id.eq.${filters.q}`);

  const [{ data, error, count }, pending] = await Promise.all([
    query.range(from, from + VERIFICATION_PAGE_SIZE - 1),
    db.from('player_verifications').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const items = ((data ?? []) as VerificationRow[]).map((r) => toVerificationItem(r));

  // Signed URLs for real bucket paths only (legacy https rows are shown as links, not images).
  const paths = items.filter((i) => isStoragePath(i.screenshotPath, i.userId)).map((i) => i.screenshotPath);
  const screenshots = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await db.storage.from(VERIFICATION_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
    for (const s of signed ?? []) if (s.signedUrl && s.path) screenshots.set(s.path, s.signedUrl);
  }

  const userIds = [...new Set(items.map((i) => i.userId))];
  const heroIds = [...new Set(items.flatMap((i) => i.heroIds))];
  const pendingItems = items.filter((i) => i.status === 'pending');
  const [profiles, heroes, active] = await Promise.all([
    userIds.length ? db.from('profiles').select('id,display_name').in('id', userIds) : Promise.resolve({ data: [] }),
    heroIds.length ? db.from('heroes').select('id,name').in('id', heroIds) : Promise.resolve({ data: [] }),
    pendingItems.length
      ? db
          .from('player_verifications')
          .select('*')
          .eq('status', 'approved')
          .gt('expires_at', nowIso)
          .in('mlbb_player_id', [...new Set(pendingItems.map((i) => i.playerId))])
      : Promise.resolve({ data: [] }),
  ]);

  const total = count ?? 0;
  return ok({
    items,
    total,
    pages: Math.max(1, Math.ceil(total / VERIFICATION_PAGE_SIZE)),
    pendingCount: pending.count ?? 0,
    screenshots,
    names: new Map(((profiles.data ?? []) as { id: string; display_name: string }[]).map((p) => [p.id, p.display_name])),
    heroNames: new Map(((heroes.data ?? []) as { id: string; name: Localized }[]).map((h) => [h.id, h.name])),
    clashes: findAccountClashes(pendingItems, ((active.data ?? []) as VerificationRow[]).map((r) => toVerificationItem(r))),
  });
}

export type ReviewError = 'not_pending' | 'account_taken';

/** RPC errors that the review page explains specifically; everything else uses DB error codes. */
export function reviewErrorOf(error: { message?: string | null } | null): ReviewError | null {
  const message = (error?.message ?? '').toLowerCase();
  if (message.includes('already verified by another player')) return 'account_taken';
  if (message.includes('only pending requests')) return 'not_pending';
  return null;
}

export async function approveVerification(db: SupabaseClient, id: string, notes: string | null) {
  const { error } = await db.rpc('approve_player_verification', { p_verification_id: id, p_notes: notes });
  return error ? { ok: false as const, error: reviewErrorOf(error) ?? mapDbError(error) ?? 'unknown' } : { ok: true as const };
}

export async function rejectVerification(db: SupabaseClient, id: string, reason: string) {
  const { error } = await db.rpc('reject_player_verification', { p_verification_id: id, p_reason: reason });
  return error ? { ok: false as const, error: reviewErrorOf(error) ?? mapDbError(error) ?? 'unknown' } : { ok: true as const };
}
