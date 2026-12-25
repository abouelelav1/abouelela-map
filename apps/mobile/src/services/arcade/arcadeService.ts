import { mapArcadeError, parsePrize, parseResult, parseStatus, type ArcadeErrorCode, type ArcadeGame, type ArcadeStatus, type Prize, type RoundResult } from '@/domain/arcade/rules';
import { getSupabaseClient } from '@/lib/supabase';

/** Games arena (server functions of migration 047). The app sends answers; the server decides every prize. */
export class ArcadeError extends Error {
  constructor(readonly code: ArcadeErrorCode) {
    super(code);
    this.name = 'ArcadeError';
  }
}

async function call(name: string, args?: Record<string, unknown>): Promise<unknown> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new ArcadeError('offline');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new ArcadeError(mapArcadeError(error.message));
  return data;
}

export const fetchArcadeStatus = async (): Promise<ArcadeStatus> => parseStatus(await call('arcade_status'));

export async function startRound(game: ArcadeGame): Promise<{ id: string; payload: unknown }> {
  const data = (await call('start_arcade_round', { p_game: game })) as { id?: unknown; payload?: unknown } | null;
  if (typeof data?.id !== 'string') throw new ArcadeError('unknown');
  return { id: data.id, payload: data.payload };
}
export type RoundAnswers = { answers: { i: number; a: string | null }[] } | { times: number[] } | { moves: number };
export const finishRound = async (id: string, result: RoundAnswers): Promise<RoundResult> => parseResult(await call('finish_arcade_round', { p_round: id, p_result: result }));

export async function spinWheel(): Promise<{ slot: number; prize: Prize }> {
  const data = (await call('spin_daily_wheel')) as { slot?: unknown; prize?: unknown } | null;
  const prize = parsePrize(data?.prize);
  if (typeof data?.slot !== 'number' || !prize) throw new ArcadeError('unknown');
  return { slot: data.slot, prize };
}
export async function openChest(): Promise<Prize> {
  const prize = parsePrize(await call('open_daily_chest'));
  if (!prize) throw new ArcadeError('unknown');
  return prize;
}

export interface BoardRow {
  rank: number;
  playerNumber: number;
  name: string;
  avatarPath: string | null;
  timeMs: number;
  mine: boolean;
}
export async function fetchBoard(game: ArcadeGame): Promise<BoardRow[]> {
  const data = await call('get_arcade_leaderboard', { p_game: game, p_limit: 20 });
  return (Array.isArray(data) ? (data as Record<string, unknown>[]) : []).map((r) => ({
    rank: Number(r.rank), playerNumber: Number(r.player_number), name: String(r.display_name ?? ''),
    avatarPath: typeof r.avatar_path === 'string' ? r.avatar_path : null, timeMs: Number(r.time_ms), mine: r.mine === true,
  }));
}
