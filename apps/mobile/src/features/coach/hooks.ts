import { gradeTest, type OptionKey, type Scenario, type TestItem } from '@abouelela/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { EMPTY_PROGRESS, mergeProgress, parseProgress, withDecision, withTest, type CoachProgress } from '@/domain/coach/progress';
import { useRefreshRewards } from '@/features/arcade/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { parseStoredJson } from '@/lib/storedJson';
import { isSupabaseConfigured } from '@/lib/supabase';
import { analytics } from '@/services/analytics';
import * as api from '@/services/coach/coachService';

const online = isSupabaseConfigured();
const storageKey = (userId: string | null) => `mobapro.coach.v1.${userId ?? 'guest'}`;
const localKey = (userId: string | null) => ['coach', 'local', userId] as const;
const serverKey = (userId: string | null) => ['coach', 'server', userId] as const;
const read = async (userId: string | null) => parseProgress(parseStoredJson<unknown>(await AsyncStorage.getItem(storageKey(userId)), {}));

/** Situations solved and hero levels: this phone's copy joined with the account's. */
export function useCoachProgress() {
  const { userId, ready } = useAuthSession();
  const local = useQuery({ queryKey: localKey(userId), queryFn: () => read(userId), enabled: ready, networkMode: 'always', staleTime: Infinity });
  const server = useQuery({ queryKey: serverKey(userId), queryFn: () => api.fetchCoachProgress(userId!), enabled: ready && online && Boolean(userId), staleTime: 60_000 });
  const progress = useMemo(() => mergeProgress(server.data ?? EMPTY_PROGRESS, local.data ?? EMPTY_PROGRESS), [server.data, local.data]);
  // Reading the phone cannot fail for long; the account's copy may arrive later or never.
  return { progress, ready: !local.isPending && !(server.isPending && server.fetchStatus === 'fetching') };
}

function useKeep() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  return async (change: (p: CoachProgress) => CoachProgress) => {
    const next = change(await read(userId));
    qc.setQueryData(localKey(userId), next);
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(next)).catch(() => undefined);
  };
}

export type Saved = { status: 'saved'; prize: api.Prize } | { status: 'practice'; why: 'guest' | 'today' | 'offline' | 'error' };
async function save(userId: string | null, send: () => Promise<api.Prize>): Promise<Saved> {
  if (!userId || !online) return { status: 'practice', why: userId ? 'offline' : 'guest' };
  try {
    return { status: 'saved', prize: await send() };
  } catch (e) {
    const code = e instanceof api.CoachError ? e.code : 'unknown';
    return { status: 'practice', why: code === 'today' || code === 'offline' ? code : code === 'signed_out' ? 'guest' : 'error' };
  }
}

/** Sends a map decision. The explanation never waits for it. */
export function useDecide() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const keep = useKeep();
  const refresh = useRefreshRewards();
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ scenario, choice }: { scenario: Scenario; choice: OptionKey }) => {
      const grade = scenario.options.find((o) => o.key === choice)?.grade ?? 0;
      analytics.track({ name: 'coach_decision', scenario: scenario.id, grade });
      await keep((p) => withDecision(p, scenario.id, grade));
      const saved = await save(userId, () => api.submitDecision(scenario.id, choice));
      if (saved.status === 'saved') {
        void qc.invalidateQueries({ queryKey: serverKey(userId) });
        if (saved.prize.coins + saved.prize.xp > 0) refresh();
      }
      return saved;
    },
  });
}

export function useSubmitTest(heroId: string) {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const keep = useKeep();
  const refresh = useRefreshRewards();
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ items, answers }: { items: readonly TestItem[]; answers: Record<string, OptionKey> }) => {
      const result = gradeTest(items, answers);
      analytics.track({ name: 'hero_test', hero: heroId, score: result.score });
      await keep((p) => withTest(p, heroId, result));
      const saved = await save(userId, () => api.submitHeroTest(heroId, answers));
      if (saved.status === 'saved') {
        void qc.invalidateQueries({ queryKey: ['coach', 'server'] });
        void qc.invalidateQueries({ queryKey: ['coach', 'player'] });
        if (saved.prize.coins + saved.prize.xp > 0) refresh();
      }
      return { result, saved };
    },
  });
}

export function usePlayerHeroLevels(playerNumber: number | null) {
  return useQuery({ queryKey: ['coach', 'player', playerNumber], queryFn: () => api.fetchPlayerHeroLevels(playerNumber!), enabled: online && playerNumber !== null, staleTime: 60_000 });
}
