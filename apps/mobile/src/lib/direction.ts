import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { DevSettings, I18nManager } from 'react-native';

const RELOAD_GUARD_KEY = 'abouelela.rtl-reload-guard';
const RELOAD_GUARD_WINDOW_MS = 15_000;

/** Whether the native layout direction already matches the requested one. */
export function directionMatches(wantRTL: boolean): boolean {
  return I18nManager.isRTL === wantRTL;
}

async function reloadApp(): Promise<void> {
  try {
    await Updates.reloadAsync();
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
  I18nManager.allowRTL(true);
  I18nManager.swapLeftAndRightInRTL(true);
  if (directionMatches(wantRTL)) return false;

  const target = wantRTL ? 'rtl' : 'ltr';
  const raw = await AsyncStorage.getItem(RELOAD_GUARD_KEY);
  if (raw) {
    const guard = JSON.parse(raw) as { target: string; at: number };
    if (guard.target === target && Date.now() - guard.at < RELOAD_GUARD_WINDOW_MS) {
      return false;
    }
  }

  I18nManager.forceRTL(wantRTL);
  await AsyncStorage.setItem(RELOAD_GUARD_KEY, JSON.stringify({ target, at: Date.now() }));
  await reloadApp();
  return true;
}
