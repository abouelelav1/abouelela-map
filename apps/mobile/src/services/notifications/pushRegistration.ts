import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { colors } from '@/theme';

import { removeExpoPushToken, saveExpoPushToken } from './notificationsService';

/** The token this device registered in this session (removed again on sign-out). */
let currentToken: string | null = null;

export type PushRegistrationResult = 'registered' | 'denied' | 'unsupported' | 'failed';

/** Foreground behaviour: show the banner and add it to the list, no sound. */
export function configureForegroundNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'MOBA PRO',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: colors.primary,
    vibrationPattern: [0, 200, 120, 200],
  });
}

function easProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/**
 * Asks for permission (once; Android 13+ shows the system prompt), gets the Expo push token and
 * saves it for the signed-in player through `upsert_push_token`. Never throws.
 */
export async function registerForPush(locale: 'ar' | 'en'): Promise<PushRegistrationResult> {
  try {
    if (!Device.isDevice || Platform.OS === 'web') return 'unsupported';
    await ensureAndroidChannel();
    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return 'denied';
    const projectId = easProjectId();
    if (!projectId) return 'unsupported';
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const saved = await saveExpoPushToken(token, locale);
    if (!saved) return 'failed';
    currentToken = token;
    return 'registered';
  } catch {
    return 'failed';
  }
}

/** Detaches this device from the account so the next player on it gets no one else's pushes. */
export async function unregisterPush(): Promise<void> {
  const token = currentToken;
  currentToken = null;
  if (token) await removeExpoPushToken(token).catch(() => undefined);
}

export const isPhysicalDevice = () => Device.isDevice;
