import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { parseDrillsDone, withDrill, type DrillsDone } from '@/domain/mastery/store';
import { useAuthSession } from '@/hooks/useAuthSession';
import { parseStoredJson } from '@/lib/storedJson';
import { analytics } from '@/services/analytics';

const storageKey = (userId: string | null) => `mobapro.mastery.drills.v1.${userId ?? 'guest'}`;
const queryKey = (userId: string | null) => ['mastery', 'drills', userId] as const;
const read = async (userId: string | null) => parseDrillsDone(parseStoredJson<unknown>(await AsyncStorage.getItem(storageKey(userId)), {}));

/** Ticked drills, kept on this phone per account. */
export function useDrillsDone() {
  const { userId, ready } = useAuthSession();
  return useQuery({ queryKey: queryKey(userId), queryFn: () => read(userId), enabled: ready, networkMode: 'always', staleTime: Infinity });
}

export function useSetDrill(heroId: string) {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const key = queryKey(userId);
  return useMutation({
    networkMode: 'always',
    // One at a time, so two quick taps cannot overwrite each other.
    scope: { id: 'mastery-drills' },
    mutationFn: async (v: { drillId: string; done: boolean }) => {
      const next = withDrill(await read(userId), heroId, v.drillId, v.done);
      await AsyncStorage.setItem(storageKey(userId), JSON.stringify(next));
    },
    onMutate: (v) => {
      qc.setQueryData<DrillsDone>(key, (all) => withDrill(all ?? {}, heroId, v.drillId, v.done));
    },
    onSuccess: (_d, v) => analytics.track({ name: 'mastery_drill', hero: heroId, done: v.done }),
    onError: () => void qc.invalidateQueries({ queryKey: key }),
  });
}
