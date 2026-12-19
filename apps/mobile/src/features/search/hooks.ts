import { useQuery } from '@tanstack/react-query';

import { shouldSearchCommunity } from '@/domain/search/community';
import { searchCommunity } from '@/services/search/communitySearchService';

/** Online players / teams / tournaments for a (debounced) query; game data stays offline in useGameSearch. */
export function useCommunitySearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ['search', 'community', q],
    queryFn: () => searchCommunity(q),
    enabled: shouldSearchCommunity(q),
    staleTime: 30_000,
    retry: false,
  });
}
