import { EMPTY_COMMUNITY, parseCommunityResults, type CommunityResults } from '@/domain/search/community';
import { getSupabaseClient } from '@/lib/supabase';

/** Players / teams / tournaments search (migration 025). Returns empty results when offline or unconfigured. */
export async function searchCommunity(query: string): Promise<CommunityResults> {
  const supabase = getSupabaseClient();
  if (!supabase) return EMPTY_COMMUNITY;
  const { data, error } = await supabase.rpc('search_community', { p_query: query.trim(), p_limit: 5 });
  if (error) throw error;
  return parseCommunityResults(data);
}
