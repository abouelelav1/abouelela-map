import {
  mapModerationError,
  parseBlockedPlayers,
  reportParams,
  type BlockedPlayer,
  type ModerationErrorCode,
  type ReportReason,
  type ReportTarget,
} from '@/domain/moderation/rules';
import { getSupabaseClient } from '@/lib/supabase';

/** Reports and blocks (server functions of migration 039). */
export class ModerationError extends Error {
  constructor(readonly code: ModerationErrorCode) {
    super(code);
    this.name = 'ModerationError';
  }
}

function client() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new ModerationError('offline');
  return supabase;
}

export async function reportContent(target: ReportTarget, reason: ReportReason, details: string): Promise<void> {
  const { error } = await client().rpc('report_content', reportParams(target, reason, details));
  if (error) throw new ModerationError(mapModerationError(error.message));
}

export async function setBlock(playerNumber: number, block: boolean): Promise<void> {
  const { error } = await client().rpc('set_block', { p_player_number: playerNumber, p_block: block });
  if (error) throw new ModerationError(mapModerationError(error.message));
}

export async function fetchBlockedPlayers(): Promise<BlockedPlayer[]> {
  const { data, error } = await client().rpc('my_blocks');
  if (error) throw new ModerationError(mapModerationError(error.message));
  return parseBlockedPlayers(data);
}
