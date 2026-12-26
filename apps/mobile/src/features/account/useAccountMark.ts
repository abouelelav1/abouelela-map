import { useQuery } from '@tanstack/react-query';

import { createBatcher, parseMarks, type AccountMarkKind } from '@/domain/verification/marks';
import { getSupabaseClient } from '@/lib/supabase';

const markOf = createBatcher<AccountMarkKind>(async (numbers) => {
  const supabase = getSupabaseClient();
  if (!supabase) return new Map();
  const { data, error } = await supabase.rpc('get_account_marks', { p_player_numbers: numbers });
  if (error) throw new Error(error.message);
  return parseMarks(data);
});

/** The check of one player. Names on the same screen share one request; an error only means no check. */
export function useAccountMark(playerNumber: number | null): AccountMarkKind | null {
  return useQuery({ queryKey: ['account-mark', playerNumber], queryFn: () => markOf(playerNumber!), enabled: playerNumber !== null, staleTime: 5 * 60_000, retry: 1 }).data ?? null;
}
