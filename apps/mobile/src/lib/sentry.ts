import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { reportableError } from '@/domain/system/errorReports';

/**
 * Crash and error reporting (Sentry project `moba-pro/abouelela-map`). Runs in installed builds
 * only: local, web and CI runs send nothing. The DSN is a public client key that can only send
 * reports, never read them; EXPO_PUBLIC_SENTRY_DSN overrides it.
 * No personal data: default PII is off and a player is only the anonymous account id.
 */
const APP_DSN = 'https://1309a37c52d639f3e3feadfed6bbecb6@o4512628506427392.ingest.de.sentry.io/4512628524122192';
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN || (!__DEV__ && Platform.OS !== 'web' ? APP_DSN : undefined);

export const sentryEnabled = Boolean(dsn);

if (dsn) {
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    environment: Updates.channel || (__DEV__ ? 'development' : 'production'),
    release: `moba-pro@${Constants.expoConfig?.version ?? '0.0.0'}`,
    tracesSampleRate: 0.1,
    enableAutoSessionTracking: true,
  });
  // Which over-the-air update was running, so a bad update is easy to spot.
  Sentry.setTag('update_id', Updates.updateId ?? 'embedded');
}

/** Links later errors to the signed-in account id (or clears it on sign-out). */
export function setCrashUser(userId: string | null): void {
  if (!sentryEnabled) return;
  Sentry.setUser(userId ? { id: userId } : null);
}

/** Reports a handled failure unless it is an everyday one (offline, expired session, known rule). */
export function reportError(error: unknown, where: string): void {
  if (!sentryEnabled) return;
  const e = reportableError(error);
  if (e) Sentry.captureException(e, { tags: { where } });
}

export const wrapRoot = Sentry.wrap;
