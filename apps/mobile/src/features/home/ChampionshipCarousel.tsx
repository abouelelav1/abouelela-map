import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Clock3, Play, Timer } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { competeArt } from '@/assets/uiArt';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/AppText';
import { countdownText, homeShowcaseTournaments, type TournamentSummary } from '@/domain/tournaments/rules';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, radius, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

import { useTournamentList } from './hooks';

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function LiveDot() {
  const v = useSharedValue(1);
  useEffect(() => {
    v.value = withRepeat(withSequence(withTiming(0.3, { duration: 600 }), withTiming(1, { duration: 600 })), -1, false);
  }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[styles.liveDot, style]} />;
}

function Slide({ t, width, isAr, now }: { t: TournamentSummary; width: number; isAr: boolean; now: number }) {
  const live = t.status === 'in_progress';
  const title = isAr ? t.title.ar : t.title.en;
  const prize = t.prizePool ? (isAr ? t.prizePool.ar : t.prizePool.en) : null;
  const target = live ? null : Date.parse(t.registrationClosesAt);
  const format = t.teamSize === 5 ? '5v5' : '1v1';
  return (
    <Pressable
      onPress={() => router.push(`/tournaments/${t.id}` as Href)}
      accessibilityRole="link"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.card, { width }, pressed && { opacity: 0.92 }]}
    >
      <LinearGradient colors={['#3B1C6E', '#1A1033', '#0D0A18']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.glow} />
      <Image source={competeArt.trophyArena} style={styles.trophy} contentFit="contain" />
      <View style={[styles.content, { direction: isAr ? 'rtl' : 'ltr' }]}>
        <View style={styles.badgeRow}>
          {live ? (
            <View style={styles.live}>
              <LiveDot />
              <Text style={styles.liveText}>{isAr ? 'مباشر' : 'LIVE'}</Text>
            </View>
          ) : (
            <View style={styles.open}>
              <Text style={styles.openText}>{isAr ? 'التسجيل مفتوح' : 'REGISTRATION OPEN'}</Text>
            </View>
          )}
          <Text numeric style={styles.format}>{`${format} • BO${t.bestOf}`}</Text>
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text numeric style={styles.subtitle}>
          GRAND CHAMPIONSHIP
        </Text>
        {prize ? (
          <Text style={styles.prize} numberOfLines={1}>
            {prize}
            <Text style={styles.prizeLabel}>{isAr ? '  جوايز' : '  Prize pool'}</Text>
          </Text>
        ) : null}
        <View style={styles.footer}>
          <View style={styles.meta}>
            {target ? (
              <>
                <Timer size={13} color={colors.textSecondary} />
                <Text numeric style={styles.metaText}>
                  {countdownText(target, now)}
                </Text>
              </>
            ) : (
              <>
                <Clock3 size={13} color={colors.textSecondary} />
                <Text numeric style={styles.metaText}>
                  {`${t.registeredCount}/${t.maxParticipants}`}
                </Text>
              </>
            )}
          </View>
          <View style={styles.cta}>
            <Play size={12} color="#1A1205" fill="#1A1205" />
            <Text style={styles.ctaText}>{live ? (isAr ? 'تابع الآن' : 'Follow live') : isAr ? 'سجّل دلوقتي' : 'Join now'}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** Home tournament carousel (live first, then open registration), with paging dots. */
export function ChampionshipCarousel() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { width } = useWindowDimensions();
  const list = useTournamentList();
  const now = useNow();
  const items = useMemo(() => homeShowcaseTournaments(list.data ?? [], Date.now()), [list.data]);
  const [page, setPage] = useState(0);
  const cardW = width - spacing.lg * 2;

  if (list.isPending) return <SkeletonBlock height={190} rounded={radius.xl} />;
  if (!items.length) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.ltr}>
        <FlatList
          data={items}
          keyExtractor={(t) => t.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / cardW))}
          renderItem={({ item }) => <Slide t={item} width={cardW} isAr={isAr} now={now} />}
        />
      </View>
      {items.length > 1 ? (
        <View style={styles.dots}>
          {items.map((t, i) => (
            <View key={t.id} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  ltr: { direction: 'ltr' },
  card: { height: 190, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(251,191,36,0.45)' },
  glow: { position: 'absolute', right: -40, top: -40, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(147,51,234,0.35)' },
  trophy: { position: 'absolute', right: 6, bottom: 8, width: 150, height: 150 },
  content: { flex: 1, padding: spacing.md, paddingRight: 150, gap: 3 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: tactical.live },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
  liveText: { color: '#fff', fontSize: 10, fontFamily: fontFamilyFor('cairo', '800') },
  open: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.successMuted, borderWidth: 1, borderColor: colors.success },
  openText: { color: colors.success, fontSize: 10, fontFamily: fontFamilyFor('cairo', '800') },
  format: { color: colors.textSecondary, fontSize: 11 },
  title: { color: colors.text, fontSize: fontSize.lg, lineHeight: 26, fontFamily: fontFamilyFor('cairo', '800'), textAlign: 'left' },
  subtitle: { color: '#C4B5FD', fontSize: 11, letterSpacing: 1, textAlign: 'left' },
  prize: { color: tactical.goldBright, fontSize: 22, fontFamily: fontFamilyFor('rajdhani', '700'), textAlign: 'left' },
  prizeLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: fontFamilyFor('cairo', '600') },
  footer: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: 'rgba(9,9,15,0.55)' },
  metaText: { color: colors.text, fontSize: 12 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: tactical.goldBright },
  ctaText: { color: '#1A1205', fontSize: 12, fontFamily: fontFamilyFor('cairo', '800') },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotOn: { width: 16, backgroundColor: tactical.goldBright },
});
