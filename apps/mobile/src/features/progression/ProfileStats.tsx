import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient as SvgGradient, Path, Polygon, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/AppText';
import { levelFromXp } from '@/domain/cosmetics/catalog';
import { absoluteFillObject, colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';

const SEGMENTS = 10;

/** Hexagon points centred in a w×h box. */
function hexPoints(w: number, h: number, inset = 0): string {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - inset;
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(' ');
}

/** Forged hexagon badge with the level number. */
export function LevelHex({ level, size = 64 }: { level: number; size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={`ring${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={tactical.goldBright} />
            <Stop offset="0.5" stopColor={colors.gold} />
            <Stop offset="1" stopColor="#B45309" />
          </SvgGradient>
          <SvgGradient id={`fill${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2A1F4A" />
            <Stop offset="1" stopColor="#0C0A16" />
          </SvgGradient>
        </Defs>
        <Polygon points={hexPoints(size, size, 1)} fill={`url(#ring${id})`} />
        <Polygon points={hexPoints(size, size, 4)} fill={`url(#fill${id})`} />
        <Polygon points={hexPoints(size, size, 7)} fill="none" stroke={colors.primary} strokeOpacity={0.6} strokeWidth={1} />
      </Svg>
      <Text numeric style={[styles.hexLabel, { fontSize: size * 0.14 }]}>LV</Text>
      <Text numeric style={[styles.hexValue, { fontSize: size * 0.36 }]}>{level}</Text>
    </View>
  );
}

/** XP progress: level hex, segmented forged bar with a moving sheen, and what is left. */
export function XpProgressCard({ xp, isAr }: { xp: number | null; isAr: boolean }) {
  const { level, progress, nextAt } = levelFromXp(xp ?? 0);
  const into = Math.round(progress * 500);
  const left = Math.max(0, nextAt - (xp ?? 0));
  const fill = useSharedValue(0);
  const sheen = useSharedValue(-1);
  useEffect(() => {
    fill.value = withTiming(Math.max(0.02, progress), { duration: 900, easing: Easing.out(Easing.cubic) });
    sheen.value = withDelay(900, withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.quad) }), -1, false));
  }, [progress, fill, sheen]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const sheenStyle = useAnimatedStyle(() => ({ transform: [{ translateX: sheen.value * 220 }] }));

  return (
    <View style={styles.xpCard} accessible accessibilityLabel={isAr ? `المستوى ${level}، ${into} من 500 XP` : `Level ${level}, ${into} of 500 XP`}>
      <LinearGradient colors={['#1E2027', '#0C0D11']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LevelHex level={level} />
      <View style={styles.xpBody}>
        <View style={styles.xpHead}>
          <Text style={styles.xpTitle}>{isAr ? `المستوى ${level}` : `Level ${level}`}</Text>
          <Text numeric style={styles.xpCount}>
            <Text numeric style={styles.xpCountStrong}>{into}</Text> / 500 XP
          </Text>
        </View>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, fillStyle]}>
            <LinearGradient colors={[tactical.goldBright, colors.gold, '#B45309']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            <Animated.View style={[styles.sheen, sheenStyle]}>
              <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </Animated.View>
          <View style={styles.segments} pointerEvents="none">
            {Array.from({ length: SEGMENTS - 1 }, (_, i) => (
              <View key={i} style={styles.segmentGap} />
            ))}
          </View>
        </View>
        <Text style={styles.xpLeft}>
          {level >= 100
            ? isAr
              ? 'وصلت لأعلى مستوى 🏆'
              : 'Max level 🏆'
            : isAr
              ? `باقي ${left} XP للمستوى ${level + 1}`
              : `${left} XP to level ${level + 1}`}
        </Text>
      </View>
    </View>
  );
}

type GemKind = 'level' | 'xp' | 'id';

/** Faceted emblem drawn in SVG (no flat circle icons). */
function GemIcon({ kind, size = 40 }: { kind: GemKind; size?: number }) {
  const id = useId().replace(/:/g, '');
  const stops: Record<GemKind, [string, string]> = {
    level: [tactical.goldBright, '#B45309'],
    xp: ['#C084FC', '#5B21B6'],
    id: ['#67E8F9', '#0E7490'],
  };
  const [a, b] = stops[kind];
  const s = size;
  return (
    <Svg width={s} height={s} viewBox="0 0 40 40">
      <Defs>
        <SvgGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={a} />
          <Stop offset="1" stopColor={b} />
        </SvgGradient>
      </Defs>
      {/* Diamond plate with a lighter upper facet */}
      <Polygon points="20,1 39,20 20,39 1,20" fill={`url(#g${id})`} />
      <Polygon points="20,1 39,20 20,20 1,20" fill="#FFFFFF" fillOpacity={0.14} />
      <Polygon points="20,5 35,20 20,35 5,20" fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1} />
      <G fill="#0B0A12">
        {kind === 'level' ? <Path d="M12 25 L14 15 L18 20 L20 13 L22 20 L26 15 L28 25 Z" /> : null}
        {kind === 'xp' ? <Path d="M22 9 L13 22 H19 L17 31 L27 17 H21 Z" /> : null}
        {kind === 'id' ? <Path d="M13 15 H27 V25 H13 Z M15.5 18 H20 V19.6 H15.5 Z M15.5 21 H24.5 V22.6 H15.5 Z M22 17.4 H24.5 V19.8 H22 Z" fillRule="evenodd" /> : null}
      </G>
    </Svg>
  );
}

export function StatGem({ kind, value, label }: { kind: GemKind; value: string; label: string }) {
  const accent = kind === 'level' ? colors.goldHighlight : kind === 'xp' ? '#C084FC' : '#67E8F9';
  return (
    <View style={[styles.gem, { borderColor: `${accent}55` }]} accessible accessibilityLabel={`${label} ${value}`}>
      <LinearGradient colors={['#1E2027', '#0C0D11']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.gemGlow, { backgroundColor: accent }]} />
      <GemIcon kind={kind} />
      <Text numeric style={[styles.gemValue, { color: accent }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.gemLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hexLabel: { color: colors.goldHighlight, fontWeight: fontWeight.bold, letterSpacing: 1, marginBottom: -4 },
  hexValue: { color: colors.text, fontWeight: fontWeight.black },
  xpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    overflow: 'hidden',
  },
  xpBody: { flex: 1, gap: 6 },
  xpHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  xpTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  xpCount: { color: colors.textSecondary, fontSize: fontSize.sm },
  xpCountStrong: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  track: {
    height: 14,
    borderRadius: 3,
    backgroundColor: '#0A0910',
    borderWidth: 1,
    borderColor: tactical.steel,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  fill: { height: '100%', overflow: 'hidden', borderRadius: 2 },
  sheen: { position: 'absolute', top: 0, bottom: 0, start: -60, width: 60 },
  segments: { ...absoluteFillObject, flexDirection: 'row', justifyContent: 'space-evenly' },
  segmentGap: { width: 2, height: '100%', backgroundColor: '#0A0910' },
  xpLeft: { color: colors.textSecondary, fontSize: fontSize.xs },
  gem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  gemGlow: { position: 'absolute', top: -30, width: 70, height: 60, borderRadius: 35, opacity: 0.12 },
  gemValue: { fontSize: fontSize.xl, fontWeight: fontWeight.black },
  gemLabel: { color: colors.textSecondary, fontSize: fontSize.xs },
});
