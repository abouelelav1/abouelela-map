import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';

import { subscribeToTournaments } from '@/services/tournaments/liveService';

/**
 * Refreshes tournament data when seats, status or results change on the server. Only while the
 * screen is open. Bursts (a bracket being drawn) become one refresh.
 */
export function useLiveTournaments(tournamentId: string | null = null): void {
  const qc = useQueryClient();
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || tournamentId === '') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        void qc.invalidateQueries({ queryKey: tournamentId ? ['tournaments'] : ['tournaments', 'list'] });
      }, 800);
    };
    const stop = subscribeToTournaments(tournamentId, refresh);
    return () => {
      if (timer) clearTimeout(timer);
      stop();
    };
  }, [qc, focused, tournamentId]);
}
