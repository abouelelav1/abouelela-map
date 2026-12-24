import { getSupabaseClient } from '@/lib/supabase';

export interface PlayerName {
  displayName: string;
  /** Null when the player's card is hidden from the viewer. */
  playerNumber: number | null;
}

const BATCH = 300;

/**
 * Names of players who share a tournament, team or LFG post (migration 039). Profile rows of other
 * players are private, so names come from the server function. A name is extra detail: if it cannot
 * be loaded the caller shows its generic label.
 */
export async function fetchPlayerNames(ids: readonly string[]): Promise<Map<string, PlayerName>> {
  const names = new Map<string, PlayerName>();
  const supabase = getSupabaseClient();
  const unique = [...new Set(ids.filter(Boolean))];
  if (!supabase || !unique.length) return names;
  for (let i = 0; i < unique.length; i += BATCH) {
    const { data } = await supabase.rpc('get_player_names', { p_ids: unique.slice(i, i + BATCH) });
    for (const row of (Array.isArray(data) ? data : []) as { id: string; display_name: string | null; player_number: number | string | null }[]) {
      const displayName = row.display_name?.trim();
      if (displayName) names.set(row.id, { displayName, playerNumber: row.player_number === null ? null : Number(row.player_number) });
    }
  }
  return names;
}
