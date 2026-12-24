import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { parseRetriProgress, withResult, type RoundResult } from '@/domain/academy/retri';
import { useAuthSession } from '@/hooks/useAuthSession';
import { parseStoredJson } from '@/lib/storedJson';

const key = (userId: string | null) => `mobapro.academy.retri.v1.${userId ?? 'guest'}`;
const read = async (userId: string | null) => parseRetriProgress(parseStoredJson<unknown>(await AsyncStorage.getItem(key(userId)).catch(() => null), {}));

/** Stars per level, kept on this phone (there is no leaderboard for this game yet). */
export function useRetriProgress() {
  const { userId, ready } = useAuthSession();
  return useQuery({ queryKey: ['academy', 'retri', userId], queryFn: () => read(userId), enabled: ready, networkMode: 'always' });
}

export function useSaveRetri() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (v: { level: number; results: RoundResult[] }) => {
      const next = withResult(await read(userId), v.level, v.results);
      await AsyncStorage.setItem(key(userId), JSON.stringify(next));
      return next;
    },
    onSuccess: (next) => qc.setQueryData(['academy', 'retri', userId], next),
  });
}
