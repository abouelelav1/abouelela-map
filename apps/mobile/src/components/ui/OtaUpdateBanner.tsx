import { LinearGradient } from 'expo-linear-gradient';
import * as Updates from 'expo-updates';
import { RefreshCw, Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

export function OtaUpdateBanner() {
  const insets = useSafeAreaInsets();
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  const { isDownloading: nativeDownloading, isUpdatePending } = Updates.useUpdates();
  const [manualDownloading, setManualDownloading] = useState(false);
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
          setManualDownloading(true);
          await Updates.fetchUpdateAsync();
          if (active) {
            setManualDownloading(false);
            setManualReady(true);
          }
        }
      } catch {
        if (active) setManualDownloading(false);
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

  const downloading = nativeDownloading || manualDownloading;
  const ready = isUpdatePending || manualReady;

  if (!downloading && !ready) return null;

  const applyUpdate = () => {
    if (!ready || reloading) return;
    setReloading(true);
    void Updates.reloadAsync().catch(() => setReloading(false));
  };

  const label = reloading
    ? isAr
      ? 'جاري تطبيق التحديث...'
      : 'Applying update...'
    : ready
      ? isAr
        ? 'تحديث جديد جاهز — اضغط للتطبيق الآن'
        : 'Update ready — tap to restart'
      : isAr
        ? 'جاري تحميل تحديث جديد...'
        : 'Downloading new update...';

  return (
    <Animated.View
      entering={FadeInUp.duration(260)}
      exiting={FadeOutUp.duration(200)}
      style={[styles.wrap, { top: Math.max(insets.top + 8, 16) }]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={applyUpdate}
        disabled={!ready || reloading}
        accessibilityRole={ready ? 'button' : 'text'}
        accessibilityLiveRegion="polite"
        style={({ pressed }) => [styles.pressable, ready && shadow.glow, pressed && styles.pressed]}
      >
        <LinearGradient
          colors={ready ? gradients.primary : gradients.highlight}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.banner, { borderColor: ready ? colors.goldHighlight : colors.glowBorder }]}
        >
          <View style={styles.left}>
            {ready && !reloading ? (
              <Sparkles size={18} color={colors.goldHighlight} />
            ) : (
              <ActivityIndicator size="small" color={colors.goldHighlight} />
            )}
            <Text style={styles.text} numberOfLines={1}>
              {label}
            </Text>
          </View>
          {ready ? (
            <View style={styles.cta}>
              <RefreshCw size={14} color={colors.background} />
            </View>
          ) : null}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 9999,
    alignItems: 'center',
  },
  pressable: {
    width: '100%',
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.88 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  text: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    flexShrink: 1,
    textAlign: 'left',
  },
  cta: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.goldHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
