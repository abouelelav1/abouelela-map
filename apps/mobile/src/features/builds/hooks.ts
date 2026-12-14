import type { Build } from '@abouelela/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useAuthSession } from '@/hooks/useAuthSession';
import { getUserBuildsRepository } from '@/repositories';

export const myBuildKeys = {
  all: ['my-builds'] as const,
  one: (id: string) => ['my-builds', id] as const,
};

export function useMyBuilds() {
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: myBuildKeys.all, queryFn: () => getUserBuildsRepository().list(), networkMode: 'always' });

  // When signed in, push builds that were saved offline / as a guest.
  useEffect(() => {
    if (!userId) return;
    void getUserBuildsRepository()
      .syncPending(userId)
      .then((n) => {
        if (n > 0) void queryClient.invalidateQueries({ queryKey: myBuildKeys.all });
      });
  }, [userId, queryClient]);

  return query;
}

export function useMyBuild(id: string | undefined) {
  return useQuery({
    queryKey: myBuildKeys.one(id ?? ''),
    queryFn: () => getUserBuildsRepository().get(id ?? ''),
    enabled: Boolean(id),
    networkMode: 'always',
  });
}

export function useSaveBuild() {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  return useMutation({
    mutationFn: (input: { build: Build; isPublic: boolean }) => getUserBuildsRepository().save(input.build, { isPublic: input.isPublic, userId }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: myBuildKeys.all });
      queryClient.setQueryData(myBuildKeys.one(saved.build.id), saved);
    },
  });
}

export function useDeleteBuild() {
  const queryClient = useQueryClient();
  const { userId } = useAuthSession();
  return useMutation({
    mutationFn: (id: string) => getUserBuildsRepository().remove(id, userId),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: myBuildKeys.all }),
  });
}
