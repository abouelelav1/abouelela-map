import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import type { Game, GameSettings, WheelRow } from './domain/arcade';

export interface ArcadeStats {
  games: Partial<Record<Game, { rounds: number; players: number; coins: number; score: number }>>;
  players: number;
  spins: number;
  chests: number;
  pieces: number;
}
export interface ArcadeAdmin {
  games: GameSettings[];
  wheel: WheelRow[];
  stats: ArcadeStats;
  /** Price of everything the shop sells for Coins. */
  shopCoins: number;
}

export async function loadArcade(db: SupabaseClient): Promise<Result<ArcadeAdmin>> {
  const [games, wheel, stats, shop] = await Promise.all([
    db.from('arcade_games').select('slug,coins_per_day,xp_per_day,is_active').order('slug'),
    db.from('arcade_wheel').select('slot,kind,amount,weight').order('slot'),
    db.rpc('admin_arcade_stats'),
    db.from('cosmetic_items').select('price_coins').eq('is_active', true).is('deleted_at', null).not('price_coins', 'is', null),
  ]);
  const error = games.error ?? wheel.error ?? stats.error ?? shop.error;
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({
    games: (games.data ?? []) as GameSettings[],
    wheel: (wheel.data ?? []) as WheelRow[],
    stats: stats.data as ArcadeStats,
    shopCoins: (shop.data ?? []).reduce((s, r) => s + Number(r.price_coins), 0),
  });
}

export async function saveGame(db: SupabaseClient, g: GameSettings): Promise<Result<void>> {
  const { data, error } = await db.from('arcade_games').update({ coins_per_day: g.coins_per_day, xp_per_day: g.xp_per_day, is_active: g.is_active, updated_at: new Date().toISOString() }).eq('slug', g.slug).select('slug');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}
export async function saveSlice(db: SupabaseClient, w: WheelRow): Promise<Result<void>> {
  const { data, error } = await db.from('arcade_wheel').update({ kind: w.kind, amount: w.amount, weight: w.weight }).eq('slot', w.slot).select('slot');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}
