import { Platform } from 'react-native';

import { getSupabaseClient } from '@/lib/supabase';

export type PushPlatform = 'android' | 'ios' | 'web';

function resolvePlatform(): PushPlatform {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'web') return 'web';
  return 'android';
}

/**
 * Registers or refreshes the user's Expo Push Token in `public.user_push_tokens`
 * so MOBA PRO can notify players about:
 * - Seasonal 90-day verification approvals / rejections
 * - 7-day seasonal renewal reminders
 * - Upcoming tournament match schedules & disputes
 */
export async function savePushToken(
  userId: string,
  expoPushToken: string,
  deviceName?: string,
): Promise<{ ok: boolean; error?: string }> {
  const token = expoPushToken.trim();
  if (token.length < 16) return { ok: false, error: 'invalid_token' };

  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'offline' };

  const { error } = await supabase.from('user_push_tokens').upsert(
    {
      user_id: userId,
      expo_push_token: token,
      platform: resolvePlatform(),
      device_name: deviceName ?? null,
      enabled: true,
    },
    { onConflict: 'user_id,expo_push_token' },
  );

  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Disables a push token on sign-out or when the user mutes notifications. */
export async function disablePushToken(userId: string, expoPushToken: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase
    .from('user_push_tokens')
    .update({ enabled: false })
    .eq('user_id', userId)
    .eq('expo_push_token', expoPushToken);
}
