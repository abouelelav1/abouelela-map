import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthSession } from '@/hooks/useAuthSession';
import { getProfileRepository, type ProfileUpdate } from '@/repositories';
import { getAuthService } from '@/services/auth/authService';

export const profileKeys = { mine: (userId: string | null) => ['profile', userId] as const };

export function useMyProfile() {
  const { userId } = useAuthSession();
  return useQuery({
    queryKey: profileKeys.mine(userId),
    queryFn: () => getProfileRepository()!.getMine(userId!),
    enabled: Boolean(userId && getProfileRepository()),
  });
}

export function useUpdateProfile() {
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: ProfileUpdate) => {
      const repo = getProfileRepository();
      if (!repo || !userId) throw new Error('not signed in');
      return repo.updateMine(userId, update);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: profileKeys.mine(userId) }),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => getAuthService().signOut(),
    onSuccess: () => {
      // Drop everything tied to the previous account (profile, XP progress, owned cosmetics). The catalogue stays.
      queryClient.removeQueries({ queryKey: ['profile'] });
      queryClient.removeQueries({ queryKey: ['cosmetics', 'progress'] });
      queryClient.removeQueries({ queryKey: ['cosmetics', 'owned'] });
    },
  });
}
