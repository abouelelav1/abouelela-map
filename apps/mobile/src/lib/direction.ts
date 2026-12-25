import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { DevSettings, I18nManager, Platform } from 'react-native';

import { parseStoredJson } from './storedJson';

const RELOAD_GUARD_KEY = 'abouelela.rtl-reload-guard';
const RELOAD_GUARD_WINDOW_MS = 15_000;

/** Dark screen while the JS bundle restarts; without it Android shows a white flash. */
export const RELOAD_SCREEN = { backgroundColor: '#09090F', fade: true, spinner: { enabled: true, color: '#FBBF24', size: 'large' } } as const;

/** Whether the native layout direction already matches the requested one. */
export function directionMatches(wantRTL: boolean): boolean {
  return I18nManager.isRTL === wantRTL;
}

async function reloadApp(): Promise<void> {
  try {
    await Updates.reloadAsync({ reloadScreenOptions: RELOAD_SCREEN });
  } catch {
    // expo-updates is unavailable in some dev clients — fall back to a JS reload.
    DevSettings.reload();
  }
}

/**
 * Switch the native layout direction (RTL for Arabic, LTR for English) and restart the JS
 * bundle so every screen re-lays out. A short-lived guard prevents a reload loop on platforms
 * where forcing the direction has no effect (e.g. a build without RTL support).
 *
 * @returns `true` if a reload was triggered.
 */
export async function applyLayoutDirection(wantRTL: boolean): Promise<boolean> {
  if (Platform.OS === 'web') {
    // The web preview has no native layout direction: flip the document instead (no reload).
    if (typeof document !== 'undefined') {
      document.documentElement.dir = wantRTL ? 'rtl' : 'ltr';
      document.documentElement.lang = wantRTL ? 'ar' : 'en';
    }
    return false;
  }

  I18nManager.allowRTL(true);
  if (typeof I18nManager.swapLeftAndRightInRTL === 'function') I18nManager.swapLeftAndRightInRTL(true);
  if (directionMatches(wantRTL)) return false;

  const target = wantRTL ? 'rtl' : 'ltr';
  const raw = await AsyncStorage.getItem(RELOAD_GUARD_KEY);
  if (raw) {
    const guard = parseStoredJson<{ target: string; at: number } | null>(raw, null);
    if (guard?.target === target && Date.now() - guard.at < RELOAD_GUARD_WINDOW_MS) {
      return false;
    }
  }

  I18nManager.forceRTL(wantRTL);
  await AsyncStorage.setItem(RELOAD_GUARD_KEY, JSON.stringify({ target, at: Date.now() }));
  await reloadApp();
  return true;
}
