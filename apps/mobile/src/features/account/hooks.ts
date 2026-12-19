import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthSession } from '@/hooks/useAuthSession';
import { getProfileRepository, type ProfileUpdate } from '@/repositories';
import { fetchMyAccountStatus } from '@/services/account/accountStatusService';
import { getAuthService } from '@/services/auth/authService';
import { unregisterPush } from '@/services/notifications/pushRegistration';

export const profileKeys = { mine: (userId: string | null) => ['profile', userId] as const };

export function useMyProfile() {
  const { userId } = useAuthSession();
  return useQuery({
    queryKey: profileKeys.mine(userId),
    queryFn: () => getProfileRepository()!.getMine(userId!),
    enabled: Boolean(userId && getProfileRepository()),
  });
}

/** Suspension status; refreshed when the app returns so a lifted suspension shows quickly. */
export function useAccountStatus() {
  const { userId } = useAuthSession();
  return useQuery({
    queryKey: ['account-status', userId],
    queryFn: fetchMyAccountStatus,
    enabled: Boolean(userId),
    staleTime: 60_000,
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
    mutationFn: async () => {
      // Detach this phone from the account first, while the session can still delete its token.
      await unregisterPush();
      await getAuthService().signOut();
    },
    onSuccess: () => {
      // Drop everything tied to the previous account (profile, wallet, owned cosmetics). The catalogue stays.
      queryClient.removeQueries({ queryKey: ['profile'] });
      queryClient.removeQueries({ queryKey: ['cosmetics', 'wallet'] });
      queryClient.removeQueries({ queryKey: ['cosmetics', 'owned'] });
    },
  });
}
