import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthSession } from '@/hooks/useAuthSession';
import { getProfileRepository, type ProfileUpdate } from '@/repositories';
import type { PrivacySettings } from '@/domain/account/privacy';
import type { NotificationPrefs } from '@/domain/notifications/preferences';
import { fetchMyAccountStatus } from '@/services/account/accountStatusService';
import { AvatarFailure, pickAvatar, removeAvatar, uploadAvatar } from '@/services/account/avatarService';
import {
  deleteMyAccount,
  fetchNotificationPrefs,
  fetchPrivacy,
  requestEmailChange,
  saveNotificationPrefs,
  updatePrivacy,
} from '@/services/account/privacyService';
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

export function usePrivacySettings() {
  const { userId } = useAuthSession();
  return useQuery({ queryKey: ['privacy', userId], queryFn: () => fetchPrivacy(userId!), enabled: Boolean(userId) });
}

export function useUpdatePrivacy() {
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: PrivacySettings) => {
      if (!userId) throw new Error('not signed in');
      return updatePrivacy(userId, settings);
    },
    onMutate: async (settings) => {
      await queryClient.cancelQueries({ queryKey: ['privacy', userId] });
      const previous = queryClient.getQueryData<PrivacySettings>(['privacy', userId]);
      queryClient.setQueryData(['privacy', userId], settings);
      return { previous };
    },
    onError: (_e, _s, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(['privacy', userId], ctx.previous);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['privacy', userId] }),
  });
}

export function useNotificationPrefs() {
  const { userId } = useAuthSession();
  return useQuery({ queryKey: ['notification-prefs', userId], queryFn: () => fetchNotificationPrefs(userId!), enabled: Boolean(userId) });
}

export function useSaveNotificationPrefs() {
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (prefs: NotificationPrefs) => {
      if (!userId) throw new Error('not signed in');
      return saveNotificationPrefs(userId, prefs);
    },
    onMutate: async (prefs) => {
      await queryClient.cancelQueries({ queryKey: ['notification-prefs', userId] });
      const previous = queryClient.getQueryData<NotificationPrefs>(['notification-prefs', userId]);
      queryClient.setQueryData(['notification-prefs', userId], prefs);
      return { previous };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(['notification-prefs', userId], ctx.previous);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['notification-prefs', userId] }),
  });
}

export function useRequestEmailChange() {
  return useMutation({ mutationFn: (email: string) => requestEmailChange(email) });
}

/** Deletes the account on the server, then clears this phone (session, push token, cached data). */
export function useDeleteAccount() {
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('sign in required');
      await deleteMyAccount(userId);
      await getAuthService().signOut();
    },
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

/** Pick + upload a profile photo (or remove it). Refreshes the profile and leaderboards. */
export function useAvatar() {
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: profileKeys.mine(userId) }),
      queryClient.invalidateQueries({ queryKey: ['progression', 'leaderboard'] }),
    ]);
  const change = useMutation({
    mutationFn: async (previousPath: string | null) => {
      if (!userId) throw new AvatarFailure('offline');
      const file = await pickAvatar();
      if (!file) return null;
      return uploadAvatar(userId, file, previousPath);
    },
    onSuccess: () => void refresh(),
  });
  const remove = useMutation({
    mutationFn: async (previousPath: string | null) => {
      if (!userId) throw new AvatarFailure('offline');
      await removeAvatar(userId, previousPath);
    },
    onSuccess: () => void refresh(),
  });
  return { change, remove };
}

/** Bookmark a hero (adds/removes it from the profile's favourite heroes, max 20). */
export function useToggleFavoriteHero() {
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ heroId, current }: { heroId: string; current: readonly string[] }) => {
      const repo = getProfileRepository();
      if (!repo || !userId) throw new Error('not signed in');
      const next = current.includes(heroId) ? current.filter((id) => id !== heroId) : [...current, heroId].slice(-20);
      await repo.setFavoriteHeroes(userId, next);
      return next;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: profileKeys.mine(userId) }),
  });
}
