import * as Updates from 'expo-updates';
import { Sparkles, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { useLocale } from '@/hooks/useLocale';
import { RELOAD_SCREEN } from '@/lib/direction';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';

/** Tells the player a downloaded update is ready. Closing it is fine: the update opens at the next launch. */
export function OtaUpdateBanner() {
  const insets = useSafeAreaInsets();
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const { isUpdatePending } = Updates.useUpdates();
  const [dismissed, setDismissed] = useState(false);
  const [manualReady, setManualReady] = useState(false);
  const [reloading, setReloading] = useState(false);
  const checkingRef = useRef(false);

  useEffect(() => {
    if (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled) return;

    let active = true;
    const check = async () => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable && active) {
          await Updates.fetchUpdateAsync();
          if (active) setManualReady(true);
        }
      } catch {
        // No connection: the next launch checks again.
      } finally {
        checkingRef.current = false;
      }
    };

    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const ready = isUpdatePending || manualReady;

  if (!ready || (dismissed && !reloading)) return null;

  const applyUpdate = () => {
    if (reloading) return;
    setReloading(true);
    void Updates.reloadAsync({ reloadScreenOptions: RELOAD_SCREEN }).catch(() => setReloading(false));
  };

  const label = reloading ? (isAr ? 'بنفتح النسخة الجديدة…' : 'Opening the new version…') : isAr ? 'نسخة جديدة جاهزة' : 'New version ready';

  // At the bottom, above the tab bar: titles and back buttons stay free.
  return (
    <Animated.View entering={FadeInDown.duration(260)} exiting={FadeOutDown.duration(200)} style={[styles.wrap, { bottom: Math.max(insets.bottom, 8) + 108 }]} pointerEvents="box-none">
      <ChamferBox corners={tactical.goldEdge} cut={10} style={styles.banner}>
        {reloading ? <ActivityIndicator size="small" color={colors.goldHighlight} /> : <Sparkles size={18} color={colors.goldHighlight} />}
        <Text style={styles.text} numberOfLines={1} accessibilityLiveRegion="polite">
          {label}
        </Text>
        {reloading ? null : (
          <>
            <Pressable onPress={applyUpdate} accessibilityRole="button" style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
              <Text style={styles.ctaText}>{isAr ? 'افتحها' : 'Open'}</Text>
            </Pressable>
            <Pressable onPress={() => setDismissed(true)} accessibilityRole="button" accessibilityLabel={isAr ? 'بعدين' : 'Later'} hitSlop={10} style={styles.close}>
              <X size={18} color={colors.textSecondary} />
            </Pressable>
          </>
        )}
      </ChamferBox>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 9999 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, paddingHorizontal: spacing.md },
  text: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  cta: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.goldHighlight },
  ctaText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  close: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
});
