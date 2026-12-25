import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { reportError } from './sentry';

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error, query) => reportError(error, `query:${String(query.queryKey[0])}`) }),
  mutationCache: new MutationCache({ onError: (error, _v, _c, mutation) => reportError(error, `mutation:${String(mutation.options.mutationKey?.[0] ?? 'action')}`) }),
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      gcTime: 30 * 60 * 1000,
    },
  },
});
