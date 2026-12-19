import { ACTIVE_ACCOUNT, parseAccountStatus, type AccountStatus } from '@/domain/account/suspension';
import { getSupabaseClient } from '@/lib/supabase';

/** The signed-in player's suspension status (`my_account_status()`, migration 021). */
export async function fetchMyAccountStatus(): Promise<AccountStatus> {
  const supabase = getSupabaseClient();
  if (!supabase) return ACTIVE_ACCOUNT;
  const { data, error } = await supabase.rpc('my_account_status');
  if (error) throw error;
  return parseAccountStatus(data);
}
