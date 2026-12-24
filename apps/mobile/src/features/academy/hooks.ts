import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthSession } from '@/hooks/useAuthSession';
import { fetchBestRun, fetchPremium, fetchPro, fetchScores, fetchTrainingBoard, saveScore } from '@/services/academy/academyService';

export function useLessonScores() {
  const { userId, ready } = useAuthSession();
  return useQuery({ queryKey: ['academy', 'scores', userId], queryFn: () => fetchScores(userId), enabled: ready });
}

export function useSaveScore() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { slug: string; score: number }) => saveScore(userId, v.slug, v.score),
    onSettled: () => qc.invalidateQueries({ queryKey: ['academy', 'scores'] }),
  });
}

export function usePro() {
  const { userId } = useAuthSession();
  const q = useQuery({ queryKey: ['academy', 'pro', userId], queryFn: () => fetchPro(userId as string), enabled: Boolean(userId) });
  return { pro: q.data?.pro ?? false, until: q.data?.until ?? null };
}

/** Text of a Pro lesson or role plan; asks the server only when the player has Pro. */
export function usePremium<T>(kind: 'lesson' | 'role_plan', slug: string, enabled: boolean) {
  const { userId } = useAuthSession();
  return useQuery({
    queryKey: ['academy', 'premium', userId, kind, slug],
    queryFn: async () => (await fetchPremium(kind, slug)) as T,
    enabled: enabled && Boolean(userId),
    staleTime: 60 * 60 * 1000,
  });
}

export function useTrainingBoard() {
  return useQuery({ queryKey: ['academy', 'board'], queryFn: () => fetchTrainingBoard() });
}

export function useBestRun() {
  const { userId } = useAuthSession();
  return useQuery({ queryKey: ['academy', 'best', userId], queryFn: () => fetchBestRun(userId as string), enabled: Boolean(userId) });
}
