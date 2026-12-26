import { Cairo_400Regular } from '@expo-google-fonts/cairo/400Regular';
import { Cairo_500Medium } from '@expo-google-fonts/cairo/500Medium';
import { Cairo_600SemiBold } from '@expo-google-fonts/cairo/600SemiBold';
import { Cairo_700Bold } from '@expo-google-fonts/cairo/700Bold';
import { Cairo_800ExtraBold } from '@expo-google-fonts/cairo/800ExtraBold';
import { Cairo_900Black } from '@expo-google-fonts/cairo/900Black';
import { Rajdhani_500Medium } from '@expo-google-fonts/rajdhani/500Medium';
import { Rajdhani_600SemiBold } from '@expo-google-fonts/rajdhani/600SemiBold';
import { Rajdhani_700Bold } from '@expo-google-fonts/rajdhani/700Bold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameDataProvider } from '@/db';
import { DialogHost } from '@/components/ui/DialogHost';
import { IdeaWindow } from '@/features/support/IdeaWindow';
import { OtaUpdateBanner } from '@/components/ui/OtaUpdateBanner';
import { AccountGate } from '@/features/account/AccountGate';
import { AnalyticsBridge } from '@/features/analytics/AnalyticsBridge';
import { CrashScreen } from '@/features/system/CrashScreen';
import { MissionGuideBar } from '@/features/missions/MissionGuideBar';
import { PushBridge } from '@/features/notifications/PushBridge';
import { detectDeviceLocale, initI18n, isRTLLocale } from '@/i18n';
import { applyLayoutDirection } from '@/lib/direction';
import { queryClient } from '@/lib/queryClient';
import { wrapRoot } from '@/lib/sentry';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, navigationTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/**
 * Every opened screen ends above the phone's own navigation bar; the lists add their own space (24 or
 * more) inside that. The tabs do it themselves because of the floating bar.
 */
function RootStack() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background, paddingBottom: bottom } }}>
      <Stack.Screen name="(tabs)" options={{ contentStyle: { backgroundColor: colors.background } }} />
      <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="auth/login" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="auth/register" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="account/edit" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="account/verify" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="search" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="hero/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="stores" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="stores/[offerId]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="coach/test/[heroId]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="counters" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="counters/[heroId]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="compare" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="items" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="items/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="builds" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="builds/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="builds/create" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="draft" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="tournaments/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="tournaments/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="teams/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="teams/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="lfg/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="lfg/requests" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="missions/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="leaderboard/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="achievements/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="player/[number]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="support/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="support/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="notifications/index" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="emblems" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="spells" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="setup" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="patch" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="guide" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="tiers" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="meta" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="lanes" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="cosmetics" options={{ animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

function RootLayout() {
  const hasHydrated = useSettingsStore((s) => s.hasHydrated);
  const [ready, setReady] = useState(false);
  // A font load failure must never block the app: it falls back to the system font.
  const [fontsLoaded, fontError] = useFonts({
    Cairo_400Regular,
    Cairo_500Medium,
    Cairo_600SemiBold,
    Cairo_700Bold,
    Cairo_800ExtraBold,
    Cairo_900Black,
    Rajdhani_500Medium,
    Rajdhani_600SemiBold,
    Rajdhani_700Bold,
  });
  const fontsReady = fontsLoaded || Boolean(fontError);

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
    if (ready && fontsReady) void SplashScreen.hideAsync();
  }, [ready, fontsReady]);

  if (!ready || !fontsReady) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider value={navigationTheme}>
            <BottomSheetModalProvider>
              <StatusBar style="light" />
              <PushBridge />
              <AnalyticsBridge />
              <GameDataProvider>
                <RootStack />
                <AccountGate />
              </GameDataProvider>
              <MissionGuideBar />
              <OtaUpdateBanner />
              <IdeaWindow />
              <DialogHost />
            </BottomSheetModalProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.background } });

/** Expo Router shows this instead of closing when any screen throws. */
export { CrashScreen as ErrorBoundary };

export default wrapRoot(RootLayout);
