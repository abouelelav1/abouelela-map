import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient, Polygon, Stop } from 'react-native-svg';

import { SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { pickFeaturedTournament, seatsLeft } from '@/domain/tournaments/rules';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, gradients, radius, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

import { useTournamentList } from './hooks';

const SLANT = 22;

/** Parallelogram (slanted) points; mirrored in Arabic so the slant leans with the reading direction. */
function slantPoints(w: number, h: number, rtl: boolean) {
  return rtl ? `0,0 ${w - SLANT},0 ${w},${h} ${SLANT},${h}` : `${SLANT},0 ${w},0 ${w - SLANT},${h} 0,${h}`;
}

/**
 * Slanted live-tournament card on Home. Real data only: title, status, seats, format and prize text
 * from the tournament itself; LIVE only while the tournament is running.
 */
export function SlantedTournamentCard() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const list = useTournamentList();
  const featured = useMemo(() => pickFeaturedTournament(list.data ?? [], Date.now()), [list.data]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  if (list.isPending) return <SkeletonBlock height={130} rounded={radius.lg} />;
  if (!featured) return null;

  const live = featured.status === 'in_progress';
  const left = seatsLeft(featured);
  const title = isAr ? featured.title.ar : featured.title.en;
  const prize = featured.prizePool ? (isAr ? featured.prizePool.ar : featured.prizePool.en) : null;
  const format = featured.teamSize === 5 ? '5v5' : '1v1';

  return (
    <View style={styles.wrap}>
      <SectionHeader
        title={isAr ? 'البطولة المميزة' : 'Featured tournament'}
        subtitle={isAr ? 'دخول مجاني، والجوايز من الرعاة' : 'Free to enter, sponsor prizes'}
        actionLabel={isAr ? 'الكل' : 'All'}
        onAction={() => router.push('/tournaments' as Href)}
      />
      <Pressable
        onPress={() => router.push(`/tournaments/${featured.id}` as Href)}
        accessibilityRole="link"
        accessibilityLabel={`${title}${live ? (isAr ? '، شغالة دلوقتي' : ', running now') : ''}`}
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        {size.w > 0 ? (
          <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <LinearGradient id="slantFill" x1="0" y1="0" x2="1" y2="1">
                {gradients.gunmetal.map((c, i) => (
                  <Stop key={c + i} offset={`${(i / (gradients.gunmetal.length - 1)) * 100}%`} stopColor={c} />
                ))}
              </LinearGradient>
            </Defs>
            <Polygon points={slantPoints(size.w, size.h, isAr)} fill="url(#slantFill)" stroke={live ? tactical.live : tactical.goldEdge} strokeWidth={2} />
            {[0, 1, 2, 3].map((i) => {
              const x = isAr ? size.w - 60 + i * 9 : 40 + i * 9;
              return <Line key={i} x1={x} y1={size.h - 4} x2={x + 7} y2={size.h - 14} stroke={tactical.hazard} strokeWidth={3} />;
            })}
          </Svg>
        ) : null}
        <View style={styles.content}>
          <View style={styles.topRow}>
            {live ? (
              <View style={styles.live}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>{isAr ? 'مباشر' : 'LIVE'}</Text>
              </View>
            ) : (
              <View style={styles.open}>
                <Text style={styles.openText}>{isAr ? 'التسجيل مفتوح' : 'Registration open'}</Text>
              </View>
            )}
            <Text style={styles.format}>
              {format} • BO{featured.bestOf}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.bottomRow}>
            {prize ? (
              <Text style={styles.prize} numberOfLines={1}>
                {isAr ? 'الجايزة: ' : 'Prize: '}
                {prize}
              </Text>
            ) : null}
            {!live && left !== null ? (
              <Text style={styles.seats}>{isAr ? `${left} مكان فاضل` : `${left} seats left`}</Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  card: { minHeight: 120 },
  pressed: { opacity: 0.85 },
  content: { paddingVertical: spacing.md, paddingHorizontal: spacing.xl + spacing.sm, gap: spacing.xs },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 2, backgroundColor: tactical.live },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text },
  liveText: { color: colors.text, fontSize: fontSize.xs, fontFamily: fontFamilyFor('cairo', '800') },
  open: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderWidth: 1, borderColor: tactical.goldEdge },
  openText: { color: tactical.goldBright, fontSize: fontSize.xs, fontFamily: fontFamilyFor('cairo', '700') },
  format: { color: colors.textSecondary, fontSize: fontSize.xs, fontFamily: fontFamilyFor('rajdhani', '700') },
  title: { color: colors.text, fontSize: fontSize.lg, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 28 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  prize: { flex: 1, color: tactical.goldBright, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '700') },
  seats: { color: colors.textSecondary, fontSize: fontSize.xs },
});
