import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

/**
 * Crash and error reporting. Off unless EXPO_PUBLIC_SENTRY_DSN is set for the build / update
 * (EAS environment variable), so local and CI runs send nothing. No personal data: default PII
 * is off and the user is identified only by the anonymous Supabase id after sign-in.
 */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

export const sentryEnabled = Boolean(dsn);

if (dsn) {
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    environment: process.env.APP_ENV ?? (__DEV__ ? 'development' : 'production'),
    release: `moba-pro@${Constants.expoConfig?.version ?? '0.0.0'}`,
    tracesSampleRate: 0.1,
    enableAutoSessionTracking: true,
  });
}

/** Links later errors to the signed-in account id (or clears it on sign-out). */
export function setCrashUser(userId: string | null): void {
  if (!sentryEnabled) return;
  Sentry.setUser(userId ? { id: userId } : null);
}

export const wrapRoot = Sentry.wrap;
