import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';

import { ErrorState, SkeletonBlock } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import { ARCADE_ERRORS, chances, wheelStop, type Prize, type WheelSlice } from '@/domain/arcade/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { showDialog } from '@/lib/dialog';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

import { ArenaIcon } from './art';
import { errorCode, useArcadeStatus, useRefreshRewards, useSpin } from './hooks';
import { PrizeModal } from './PrizeModal';

const SPIN_MS = 4600;
const point = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r] as const;
};

function Face({ wheel, size }: { wheel: WheelSlice[]; size: number }) {
  const step = 360 / wheel.length;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <LinearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE9A8" /><Stop offset="0.5" stopColor="#F59E0B" /><Stop offset="1" stopColor="#92400E" />
        </LinearGradient>
      </Defs>
      <Circle cx={100} cy={100} r={98} fill="url(#rim)" />
      {wheel.map((w, i) => {
        const [x1, y1] = point(i * step, 87);
        const [x2, y2] = point((i + 1) * step, 87);
        const mid = (i + 0.5) * step;
        const fill = w.kind === 'piece' ? '#F59E0B' : i % 2 ? '#5B21B6' : '#1C1430';
        return (
          <G key={i}>
            <Path d={`M100 100 L${x1} ${y1} A87 87 0 0 1 ${x2} ${y2} Z`} fill={fill} stroke="#C99A2E" strokeWidth={1.5} />
            <G transform={`rotate(${mid} 100 100)`}>
              {w.kind === 'piece' ? <Polygon points="100,22 109,31 100,45 91,31" fill="#7C3AED" stroke="#FFFFFF" strokeWidth={1.5} /> : <SvgText x={100} y={39} textAnchor="middle" fontSize={17} fontFamily={fontFamilyFor('rajdhani', '700')} fill="#FFFFFF">{w.amount}</SvgText>}
              {w.kind === 'coins' ? <Circle cx={100} cy={51} r={6} fill="#FBBF24" stroke="#92400E" strokeWidth={1.5} /> : <SvgText x={100} y={56} textAnchor="middle" fontSize={11} fontFamily={fontFamilyFor('rajdhani', '700')} fill={w.kind === 'xp' ? '#C4A1FF' : '#2A1805'}>{w.kind === 'xp' ? 'XP' : 'RARE'}</SvgText>}
            </G>
          </G>
        );
      })}
      {Array.from({ length: 16 }, (_, i) => {
        const [x, y] = point(i * 22.5, 92.5);
        return <Circle key={i} cx={x} cy={y} r={2.4} fill={i % 2 ? '#FFF3C4' : '#7C3AED'} />;
      })}
      <Circle cx={100} cy={100} r={18} fill="url(#rim)" stroke="#2A1805" strokeWidth={2} />
    </Svg>
  );
}

/** Free daily wheel. The server picks the slice first; the animation only travels to it. */
export function WheelGame() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const status = useArcadeStatus();
  const spin = useSpin();
  const refresh = useRefreshRewards();
  const [turning, setTurning] = useState(false);
  const [prize, setPrize] = useState<Prize | null>(null);
  const [spunNow, setSpunNow] = useState(false);
  const angle = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  // Leaving mid-spin: the prize is already paid, so the balances only need a fresh read.
  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
      refresh();
    }
  }, [refresh]);

  const wheel = status.data?.wheel ?? [];
  const size = Math.min(340, width - 48);
  if (status.isLoading) return <SkeletonBlock height={size} rounded={size / 2} width={size} style={styles.center} />;
  if (wheel.length === 0) return <ErrorState onRetry={() => void status.refetch()} />;
  const used = spunNow || (status.data?.spun ?? false);
  const odds = chances(wheel);

  const onSpin = () => {
    if (!userId) {
      router.push('/auth/login');
      return;
    }
    if (turning || used || spin.isPending) return;
    setTurning(true);
    spin.mutate(undefined, {
      onSuccess: ({ slot, prize: won }) => {
        const ms = reduce ? 0 : SPIN_MS;
        angle.value = withTiming(wheelStop(slot, wheel.length, reduce ? 0 : 6, Math.random() * 0.6 - 0.3), { duration: ms, easing: Easing.out(Easing.cubic) });
        timer.current = setTimeout(() => {
          timer.current = null;
          setTurning(false);
          setSpunNow(true);
          setPrize(won);
          refresh();
        }, ms + 250);
        if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      },
      onError: (e) => {
        setTurning(false);
        const code = errorCode(e);
        if (code === 'used') setSpunNow(true);
        showDialog(isAr ? 'عجلة الحظ' : 'Lucky wheel', ARCADE_ERRORS[code][locale]);
        refresh();
      },
    });
  };
  const label = (w: WheelSlice) => (w.kind === 'piece' ? (isAr ? 'قطعة نادرة للبروفايل' : 'Rare profile piece') : w.kind === 'coins' ? (isAr ? `${w.amount} كوين` : `${w.amount} Coins`) : `${w.amount} XP`);

  return (
    <View style={styles.wrap}>
      <View style={[styles.center, { width: size, height: size + 14 }]} accessibilityLabel={isAr ? 'عجلة الجوايز' : 'Prize wheel'}>
        <Animated.View style={[{ marginTop: 14, width: size, height: size }, style]}><Face wheel={wheel} size={size} /></Animated.View>
        <View style={styles.pointer} pointerEvents="none">
          <Svg width={40} height={44}><Polygon points="20,42 3,4 37,4" fill="#F43F5E" stroke="#FFE9A8" strokeWidth={3} strokeLinejoin="round" /></Svg>
        </View>
      </View>
      <GradientButton label={turning ? (isAr ? 'بتلف…' : 'Spinning…') : !userId ? (isAr ? 'سجّل دخول عشان تلف' : 'Sign in to spin') : used ? (isAr ? 'لفّيت النهارده، ارجع بكرة' : 'Used today, come back tomorrow') : isAr ? 'لف العجلة' : 'Spin'} variant="gold" disabled={turning || (Boolean(userId) && used)} onPress={onSpin} />
      <Text style={styles.free}>{isAr ? 'مجانية مرة كل يوم. مابتتشريش بكوينز ولا فلوس ولا إعلانات.' : 'Free once a day. It cannot be bought with Coins, money or ads.'}</Text>
      <ChamferBox style={styles.odds}>
        <Text style={styles.oddsTitle}>{isAr ? 'نسبة كل جايزة' : 'Chance of each prize'}</Text>
        {wheel.map((w, i) => (
          <View key={i} style={styles.oddRow}>
            <ArenaIcon name={w.kind === 'piece' ? 'gem' : w.kind === 'coins' ? 'coin' : 'xp'} size={20} />
            <Text style={styles.oddText}>{label(w)}</Text>
            <Text numeric style={styles.oddValue}>{`${odds[i]!.toFixed(0)}%`}</Text>
          </View>
        ))}
      </ChamferBox>
      <PrizeModal prize={prize} onClose={() => setPrize(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  center: { alignSelf: 'center' },
  pointer: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  free: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  odds: { padding: spacing.lg, gap: spacing.sm },
  oddsTitle: { color: tactical.goldBright, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  oddRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  oddText: { flex: 1, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  oddValue: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: fontWeight.bold },
});
