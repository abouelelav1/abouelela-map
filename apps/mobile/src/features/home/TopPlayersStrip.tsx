import type { LeaderboardEntry } from '@/domain/progression/rules';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronLeft, ChevronRight, Crown } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';

import { Text } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { initialsOf } from '@/domain/account/avatar';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { useXpLeaderboard } from '@/features/progression/hooks';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { avatarUrlFor } from '@/services/account/avatarService';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';

const PLACE = {
  1: { color: tactical.goldBright, ring: [tactical.goldBright, colors.gold, '#B45309'] as const, pedestal: 92, avatar: 72 },
  2: { color: '#CBD5E1', ring: ['#F1F5F9', '#94A3B8', '#475569'] as const, pedestal: 64, avatar: 58 },
  3: { color: '#F59E0B', ring: ['#FDBA74', '#C2410C', '#7C2D12'] as const, pedestal: 48, avatar: 58 },
} as const;

function Avatar({ p, size, ring }: { p: LeaderboardEntry; size: number; ring: readonly [string, string, string] }) {
  const uri = avatarUrlFor(p.avatarPath);
  return (
    <LinearGradient colors={ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, padding: 3 }}>
      <View style={[styles.avatarInner, { borderRadius: (size - 6) / 2 }]}>
        {uri ? (
          <Image source={{ uri }} style={styles.fill} contentFit="cover" />
        ) : (
          <Text numeric style={[styles.initials, { fontSize: size * 0.3 }]}>
            {initialsOf(p.displayName) || '?'}
          </Text>
        )}
      </View>
    </LinearGradient>
  );
}

function PodiumSpot({ p, place }: { p: LeaderboardEntry; place: 1 | 2 | 3 }) {
  const cfg = PLACE[place];
  const w = 100;
  return (
    <Animated.View entering={FadeInUp.delay(place === 1 ? 80 : 180).duration(380)} style={styles.spot}>
      <Pressable
        onPress={() => router.push(`/player/${p.playerNumber}` as Href)}
        accessibilityRole="link"
        accessibilityLabel={`${place}. ${p.displayName}, ${p.xp} XP`}
        style={({ pressed }) => [styles.spotInner, pressed && styles.pressed]}
      >
        {place === 1 ? <Crown size={22} color={cfg.color} fill={cfg.color} /> : null}
        <Avatar p={p} size={cfg.avatar} ring={cfg.ring} />
        <Text style={styles.podiumName} numberOfLines={1}>
          {p.displayName}
        </Text>
        <Text numeric style={styles.podiumId}>
          {formatPlayerNumber(p.playerNumber)}
        </Text>
        <Text numeric style={[styles.podiumXp, { color: cfg.color }]}>
          {p.xp.toLocaleString('en-US')} XP
        </Text>
        {/* Pedestal */}
        <View style={{ width: w, height: cfg.pedestal, marginTop: 4 }}>
          <Svg width={w} height={cfg.pedestal} style={StyleSheet.absoluteFill}>
            <Polygon points={`8,0 ${w - 8},0 ${w},10 ${w},${cfg.pedestal} 0,${cfg.pedestal} 0,10`} fill="#15122A" stroke={cfg.color} strokeOpacity={0.7} strokeWidth={1.5} />
            <Polygon points={`8,0 ${w - 8},0 ${w},10 0,10`} fill={cfg.color} fillOpacity={0.35} />
          </Svg>
          <Text numeric style={[styles.pedestalNum, { color: cfg.color }]}>
            {place}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Home leaderboard: podium for the top 3, rows for #4 and #5, then a link to the full ranking. */
export function TopPlayersStrip() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const board = useXpLeaderboard();
  if (!isSupabaseConfigured() || board.isError) return null;
  const list = board.data ?? [];
  if (!board.isPending && list.length === 0) return null;
  const [first, second, third] = list;
  const rest = list.slice(3, 5);
  const Chevron = isAr ? ChevronLeft : ChevronRight;

  return (
    <Animated.View entering={FadeInDown.delay(90).duration(240)} style={styles.section}>
      <SectionHeader title={isAr ? 'أعلى اللاعيبة' : 'Top players'} subtitle={isAr ? 'ترتيب الـ XP على MOBA PRO' : 'XP ranking on MOBA PRO'} accent={colors.goldHighlight} />
      {board.isPending ? (
        <SkeletonBlock height={260} rounded={radius.xl} />
      ) : (
        <View style={styles.board}>
          <LinearGradient colors={['rgba(124,58,237,0.18)', 'rgba(9,9,15,0)']} style={StyleSheet.absoluteFill} />
          <View style={styles.podium}>
            {second ? <PodiumSpot p={second} place={2} /> : <View style={styles.spot} />}
            {first ? <PodiumSpot p={first} place={1} /> : null}
            {third ? <PodiumSpot p={third} place={3} /> : <View style={styles.spot} />}
          </View>

          {rest.map((p) => (
            <Pressable
              key={p.playerNumber}
              onPress={() => router.push(`/player/${p.playerNumber}` as Href)}
              accessibilityRole="link"
              accessibilityLabel={`${p.rank}. ${p.displayName}`}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Text numeric style={styles.rowRank}>
                {p.rank}
              </Text>
              <Avatar p={p} size={38} ring={['#7C3AED', '#4C1D95', '#2A2444']} />
              <View style={styles.flex}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {p.displayName}
                </Text>
                <Text numeric style={styles.podiumId}>
                  {formatPlayerNumber(p.playerNumber)} · LV {p.level}
                </Text>
              </View>
              <Text numeric style={styles.rowXp}>
                {p.xp.toLocaleString('en-US')} XP
              </Text>
            </Pressable>
          ))}

          <Pressable onPress={() => router.push('/leaderboard')} accessibilityRole="link" style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
            <Text style={styles.moreText}>{isAr ? 'شوف الترتيب كامل' : 'See the full ranking'}</Text>
            <Chevron size={16} color={colors.goldHighlight} />
          </Pressable>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  board: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm, overflow: 'hidden', backgroundColor: colors.surface },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 4 },
  spot: { flex: 1, alignItems: 'center' },
  spotInner: { alignItems: 'center', gap: 2 },
  fill: { width: '100%', height: '100%' },
  pressed: { opacity: 0.85 },
  avatarInner: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1930' },
  initials: { color: colors.text, fontWeight: fontWeight.black },
  podiumName: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, maxWidth: 100, textAlign: 'center' },
  podiumId: { color: colors.textSecondary, fontSize: 11 },
  podiumXp: { fontSize: fontSize.sm, fontWeight: fontWeight.black },
  pedestalNum: { position: 'absolute', top: 12, left: 0, right: 0, textAlign: 'center', fontSize: 28, fontWeight: fontWeight.black, opacity: 0.9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  rowRank: { width: 22, textAlign: 'center', color: colors.textSecondary, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  flex: { flex: 1 },
  rowName: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  rowXp: { color: colors.primaryHover, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: spacing.sm },
  moreText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
