import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import type { CoachReward, Game, GameSettings, WheelRow } from './domain/arcade';

export interface ArcadeStats {
  games: Partial<Record<Game, { rounds: number; players: number; coins: number; score: number }>>;
  players: number;
  spins: number;
  chests: number;
  pieces: number;
}
export interface CoachStats {
  situations: number;
  tests: number;
  players: number;
  coins: number;
  weak: Record<string, number>;
}
export interface ArcadeAdmin {
  rewards: CoachReward[];
  coach: CoachStats;
  games: GameSettings[];
  wheel: WheelRow[];
  stats: ArcadeStats;
  /** Price of everything the shop sells for Coins. */
  shopCoins: number;
}

export async function loadArcade(db: SupabaseClient): Promise<Result<ArcadeAdmin>> {
  const [games, wheel, stats, shop, rewards, coach] = await Promise.all([
    db.from('arcade_games').select('slug,coins_per_day,xp_per_day,is_active').order('slug'),
    db.from('arcade_wheel').select('slot,kind,amount,weight').order('slot'),
    db.rpc('admin_arcade_stats'),
    db.from('cosmetic_items').select('price_coins').eq('is_active', true).is('deleted_at', null).not('price_coins', 'is', null),
    db.from('coach_rewards').select('kind,coins,xp,per_day').order('kind'),
    db.rpc('admin_coach_stats'),
  ]);
  const error = games.error ?? wheel.error ?? stats.error ?? shop.error ?? rewards.error ?? coach.error;
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({
    games: (games.data ?? []) as GameSettings[],
    wheel: (wheel.data ?? []) as WheelRow[],
    stats: stats.data as ArcadeStats,
    rewards: (rewards.data ?? []) as CoachReward[],
    coach: coach.data as CoachStats,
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
export async function saveReward(db: SupabaseClient, r: CoachReward): Promise<Result<void>> {
  const { data, error } = await db.from('coach_rewards').update({ coins: r.coins, xp: r.xp, per_day: r.per_day, updated_at: new Date().toISOString() }).eq('kind', r.kind).select('kind');
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return (data ?? []).length === 1 ? ok(undefined) : fail('not_found');
}
