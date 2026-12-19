import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useAuthSession } from '@/hooks/useAuthSession';
import { dailyCheckIn, getMyPlayerNumber, getPlayerCard, getXpLeaderboard, listAchievements } from '@/services/progression/progressionService';

export const progressionKeys = {
  myNumber: (userId: string | null) => ['progression', 'my-number', userId] as const,
  card: (playerNumber: number | null) => ['progression', 'card', playerNumber] as const,
  leaderboard: ['progression', 'leaderboard', 'xp'] as const,
  achievements: (userId: string | null) => ['progression', 'achievements', userId] as const,
};

/** The signed-in player's public card (null for guests). */
export function useMyPlayerCard() {
  const { userId, ready } = useAuthSession();
  const number = useQuery({
    queryKey: progressionKeys.myNumber(userId),
    queryFn: () => (userId ? getMyPlayerNumber(userId) : Promise.resolve(null)),
    enabled: ready,
    staleTime: Infinity,
  });
  const card = useQuery({
    queryKey: progressionKeys.card(number.data ?? null),
    queryFn: () => getPlayerCard(number.data as number),
    enabled: typeof number.data === 'number',
  });
  return { playerNumber: number.data ?? null, card };
}

export function useXpLeaderboard() {
  return useQuery({ queryKey: progressionKeys.leaderboard, queryFn: () => getXpLeaderboard(50), staleTime: 60_000 });
}

export function useAchievements() {
  const { userId, ready } = useAuthSession();
  return useQuery({ queryKey: progressionKeys.achievements(userId), queryFn: () => listAchievements(userId), enabled: ready });
}

/** Counts today's visit once per session for signed-in players (server ignores repeats). */
export function useDailyCheckIn() {
  const { userId } = useAuthSession();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!userId || done.current === userId) return;
    done.current = userId;
    void dailyCheckIn().catch(() => undefined);
  }, [userId]);
}
