import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useAuthSession } from '@/hooks/useAuthSession';
import type { ProfileDetails } from '@/domain/progression/profileExtras';
import { nextFollowerCount, type PlayerCard } from '@/domain/progression/rules';
import {
  dailyCheckIn,
  getFollowState,
  getMyProfileDetails,
  getMyPlayerNumber,
  getPlayerCard,
  getPlayerProfile,
  getXpLeaderboard,
  listAchievements,
  saveMyProfileDetails,
  setFollow,
} from '@/services/progression/progressionService';

export const progressionKeys = {
  myNumber: (userId: string | null) => ['progression', 'my-number', userId] as const,
  card: (playerNumber: number | null) => ['progression', 'card', playerNumber] as const,
  leaderboard: ['progression', 'leaderboard', 'xp'] as const,
  achievements: (userId: string | null) => ['progression', 'achievements', userId] as const,
  follow: (userId: string | null, playerNumber: number | null) => ['progression', 'follow', userId, playerNumber] as const,
  profile: (playerNumber: number | null) => ['progression', 'profile', playerNumber] as const,
  myDetails: (userId: string | null) => ['progression', 'my-details', userId] as const,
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
  const missingNumber = number.isError && number.data === undefined;
  return {
    playerNumber: number.data ?? null,
    card,
    /** Could not be loaded (different from "guest" or "no card yet"). */
    failed: missingNumber || (card.isError && !card.data),
    // The card needs the number first, so a failed number is retried before it.
    retry: () => void (missingNumber ? number.refetch() : card.refetch()),
  };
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

/** Any player's public card by number (guests too). */
export function usePlayerCard(playerNumber: number | null) {
  return useQuery({
    queryKey: progressionKeys.card(playerNumber),
    queryFn: () => getPlayerCard(playerNumber as number),
    enabled: typeof playerNumber === 'number',
  });
}

/** Follow state + optimistic follow / unfollow for a player card (signed-in players only). */
export function useFollow(playerNumber: number | null) {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const key = progressionKeys.follow(userId, playerNumber);
  const state = useQuery({
    queryKey: key,
    queryFn: () => getFollowState(playerNumber as number),
    enabled: Boolean(userId) && typeof playerNumber === 'number',
  });
  const toggle = useMutation({
    mutationFn: (follow: boolean) => setFollow(playerNumber as number, follow),
    onMutate: async (follow: boolean) => {
      const cardKey = progressionKeys.card(playerNumber);
      await Promise.all([qc.cancelQueries({ queryKey: key }), qc.cancelQueries({ queryKey: cardKey })]);
      const wasFollowing = qc.getQueryData<boolean>(key) ?? false;
      const prevCard = qc.getQueryData<PlayerCard>(cardKey);
      qc.setQueryData(key, follow);
      if (prevCard) qc.setQueryData<PlayerCard>(cardKey, { ...prevCard, followers: nextFollowerCount(prevCard.followers, follow, wasFollowing) });
      return { wasFollowing, prevCard };
    },
    onError: (_e, _follow, ctx) => {
      if (!ctx) return;
      qc.setQueryData(key, ctx.wasFollowing);
      if (ctx.prevCard) qc.setQueryData(progressionKeys.card(playerNumber), ctx.prevCard);
    },
    onSuccess: (followers) => {
      qc.setQueryData<PlayerCard>(progressionKeys.card(playerNumber), (c) => (c ? { ...c, followers } : c));
    },
  });
  return { signedIn: Boolean(userId), following: state.data ?? false, loading: state.isPending && Boolean(userId), toggle };
}

/** Public profile extras (bio, rank, languages, play times, showcase, activity). */
export function usePlayerProfile(playerNumber: number | null) {
  return useQuery({
    queryKey: progressionKeys.profile(playerNumber),
    queryFn: () => getPlayerProfile(playerNumber!),
    enabled: playerNumber !== null,
    staleTime: 60_000,
  });
}

export function useMyProfileDetails() {
  const { userId } = useAuthSession();
  return useQuery({ queryKey: progressionKeys.myDetails(userId), queryFn: () => getMyProfileDetails(userId!), enabled: Boolean(userId) });
}

export function useSaveProfileDetails() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (details: ProfileDetails) => {
      if (!userId) throw new Error('not signed in');
      return saveMyProfileDetails(userId, details);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: progressionKeys.myDetails(userId) });
      void qc.invalidateQueries({ queryKey: ['progression', 'profile'] });
    },
  });
}
