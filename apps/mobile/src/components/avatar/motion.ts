import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { Easing, cancelAnimation, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useSettingsStore } from '@/stores/settingsStore';

/** False while the screen is hidden (tabs stay mounted) or the player asked for less motion. */
export function useMotionAllowed(): boolean {
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  return focused && !reduced;
}

/** Loose decoration (dust, sparks, turning rings): also off in the player's "light effects" mode. */
export function useDecorAllowed(): boolean {
  const lite = useSettingsStore((s) => s.liteEffects);
  return useMotionAllowed() && !lite;
}
export const useLiteEffects = () => useSettingsStore((s) => s.liteEffects);

/** A 0→1 loop on the UI thread. */
export function useLoop(durationMs: number, on: boolean, swing = false) {
  const value = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    value.value = 0;
    value.value = withRepeat(withTiming(1, { duration: durationMs, easing: swing ? Easing.inOut(Easing.sin) : Easing.linear }), -1, swing);
    return () => cancelAnimation(value);
  }, [durationMs, on, swing, value]);
  return value;
}
