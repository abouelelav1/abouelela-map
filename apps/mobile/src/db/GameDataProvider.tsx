import seed from '@abouelela/shared/seed/mlbb-seed.json';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { brandImages } from '@/lib/brandImages';
import { loadRemoteMediaMap } from '@/services/hybridMedia';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

import { bootstrapGameDatabase } from './bootstrap';
import { openGameDatabase } from './expoDatabase';
import { gameKeys } from './queryKeys';
import { createSupabaseSyncSource } from './remoteSource';
import { syncGameData, type SyncResult } from './sync';
import type { SqlDatabase } from './types';

interface GameDataContextValue {
  db: SqlDatabase;
  /** Manually check Supabase for a newer published dataset. */
  sync: () => Promise<SyncResult>;
  lastSync: SyncResult | null;
}

const GameDataContext = createContext<GameDataContextValue | null>(null);

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; db: SqlDatabase };

export function GameDataProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const syncing = useRef<Promise<SyncResult> | null>(null);

  const runSync = useCallback(
    async (db: SqlDatabase): Promise<SyncResult> => {
      if (syncing.current) return syncing.current;
      const task = syncGameData(db, createSupabaseSyncSource()).then(async (result) => {
        setLastSync(result);
        if (result.status === 'updated') await queryClient.invalidateQueries({ queryKey: gameKeys.all });
        return result;
      });
      syncing.current = task.finally(() => {
        syncing.current = null;
      });
      return syncing.current;
    },
    [queryClient],
  );

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    (async () => {
      try {
        const db = await openGameDatabase();
        await bootstrapGameDatabase(db, seed);
        if (cancelled) return;
        setState({ status: 'ready', db });
        // Background hybrid sync (delta dataset + CDN remote banners) — never blocks offline boot.
        void runSync(db);
        void loadRemoteMediaMap();
      } catch (error) {
        if (!cancelled) setState({ status: 'error', message: error instanceof Error ? error.message : String(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, runSync]);

  if (state.status === 'loading') return <BootLoading />;
  if (state.status === 'error') return <BootError message={state.message} onRetry={() => setAttempt((n) => n + 1)} />;

  const db = state.db;
  return (
    <GameDataContext.Provider value={{ db, sync: () => runSync(db), lastSync }}>{children}</GameDataContext.Provider>
  );
}

export function useGameData(): GameDataContextValue {
  const ctx = useContext(GameDataContext);
  if (!ctx) throw new Error('useGameData must be used inside <GameDataProvider>');
  return ctx;
}

export function useGameDb(): SqlDatabase {
  return useGameData().db;
}

function BootLoading() {
  const { t } = useTranslation();
  const pulse = useRef(new Animated.Value(0.88)).current;
  const bar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.04, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.92, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    const barLoop = Animated.loop(
      Animated.timing(bar, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    );
    pulseLoop.start();
    barLoop.start();
    return () => {
      pulseLoop.stop();
      barLoop.stop();
    };
  }, [bar, pulse]);

  const translateX = bar.interpolate({ inputRange: [0, 1], outputRange: [-110, 180] });

  return (
    <LinearGradient colors={gradients.screen} style={styles.center} accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
      <Animated.View style={[styles.logoRing, { transform: [{ scale: pulse }] }]}>
        <Image source={brandImages.logo} style={styles.logo} contentFit="cover" />
      </Animated.View>
      <Text style={styles.brandTitle}>MOBA PRO</Text>
      <Text style={styles.muted}>{t('data.preparing')}</Text>
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressGlow, { transform: [{ translateX }] }]} />
      </View>
    </LinearGradient>
  );
}

function BootError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.center}>
      <Text style={styles.title}>{t('common.errorTitle')}</Text>
      <Text style={styles.muted}>{t('data.bootError')}</Text>
      <Text style={styles.detail} numberOfLines={3}>
        {message}
      </Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
        <Text style={styles.buttonText}>{t('common.retry')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  logoRing: {
    width: 108,
    height: 108,
    borderRadius: 54,
    padding: 4,
    borderWidth: 2,
    borderColor: colors.goldHighlight,
    backgroundColor: colors.surface,
    shadowColor: colors.primary,
    shadowOpacity: 0.65,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  logo: { width: '100%', height: '100%', borderRadius: 50 },
  brandTitle: {
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.black,
    letterSpacing: 3,
    marginTop: spacing.xs,
  },
  progressTrack: {
    width: 180,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  progressGlow: {
    width: 90,
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.goldHighlight,
  },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.bold, textAlign: 'center' },
  muted: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'center' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
  button: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
  },
  buttonText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
});
