import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { detectDeviceLocale, initI18n, isRTLLocale } from '@/i18n';
import { applyLayoutDirection } from '@/lib/direction';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, navigationTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const hasHydrated = useSettingsStore((s) => s.hasHydrated);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    let cancelled = false;
    const locale = useSettingsStore.getState().locale ?? detectDeviceLocale();
    initI18n(locale);
    applyLayoutDirection(isRTLLocale(locale))
      .then((reloading) => {
        if (!reloading && !cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [hasHydrated]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" />
        </Stack>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
