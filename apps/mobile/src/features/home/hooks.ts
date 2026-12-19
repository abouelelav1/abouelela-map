import { useQuery } from '@tanstack/react-query';

import { useAuthSession } from '@/hooks/useAuthSession';
import { fetchUnreadNotificationCount } from '@/services/notifications/notificationsService';
import { fetchTournaments } from '@/services/tournaments/tournamentService';

/** Same key as the tournaments screen, so both share one cached list. */
export function useTournamentList() {
  return useQuery({ queryKey: ['tournaments', 'list'], queryFn: fetchTournaments, staleTime: 60_000 });
}

/** Unread inbox count for the Home bell (0 for guests). Refreshed when a push arrives. */
export function useUnreadNotificationCount() {
  const { userId, ready } = useAuthSession();
  return useQuery({
    queryKey: ['notifications', 'unread', userId],
    queryFn: () => fetchUnreadNotificationCount(userId),
    enabled: ready && Boolean(userId),
    staleTime: 30_000,
  });
}
