import type { Hero } from '@abouelela/shared';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';

import { ErrorState, RoleBadge, SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { HeroArtwork } from '@/components/ui/HeroArtwork';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { chamferPoints } from '@/components/ui/TacticalFrame';
import { heroPopArt, SHOWCASE_HERO_IDS } from '@/assets/uiArt';
import { useCurrentGameVersion, useFeaturedHeroes, useHeroesByIds } from '@/db';
import { hasFullRadar, heroRadarValues, metaLabel, RADAR_AXES, RADAR_LABELS, radarPoint } from '@/domain/heroes/radar';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, gradients, radius, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

// Animate a Path `d` (natively animatable); Polygon `points` is converted in JS and does not animate.
const AnimatedPath = Animated.createAnimatedComponent(Path);
const CARD_H = 300;
const GAP = 14;
const RADAR = 150;
const RADAR_R = 54;

/** One hero card with 3D depth driven by the carousel scroll position. */
function ShowcaseCard({ hero, index, cardW, scrollX, isAr }: { hero: Hero; index: number; cardW: number; scrollX: SharedValue<number>; isAr: boolean }) {
  const l = useLocalized();
  const step = cardW + GAP;
  const label = metaLabel(hero);

  const cardStyle = useAnimatedStyle(() => {
    const p = (scrollX.value - index * step) / step;
    return {
      transform: [
        { perspective: 900 },
        { scale: interpolate(p, [-1, 0, 1], [0.86, 1, 0.86], 'clamp') },
        { rotateY: `${interpolate(p, [-1, 0, 1], [18, 0, -18], 'clamp')}deg` },
      ],
      opacity: interpolate(p, [-1.4, 0, 1.4], [0.45, 1, 0.45], 'clamp'),
    };
  });
  const artStyle = useAnimatedStyle(() => {
    const p = (scrollX.value - index * step) / step;
    return { transform: [{ translateX: interpolate(p, [-1, 0, 1], [-28, 0, 28], 'clamp') }] };
  });
  const typeStyle = useAnimatedStyle(() => {
    const p = (scrollX.value - index * step) / step;
    return { transform: [{ translateX: interpolate(p, [-1, 0, 1], [60, 0, -60], 'clamp') }], opacity: interpolate(Math.abs(p), [0, 1], [0.22, 0], 'clamp') };
  });

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/hero/[id]', params: { id: hero.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${l(hero.name)}${label ? `, ${label}` : ''}`}
      style={{ width: cardW, marginRight: GAP }}
    >
      <Animated.View style={[styles.card, { height: CARD_H }, cardStyle]}>
        {label ? (
          <Animated.View style={[styles.kineticType, typeStyle]} pointerEvents="none">
            <Text style={styles.kineticText} numberOfLines={1}>
              {label}
            </Text>
          </Animated.View>
        ) : null}
        <Svg width={cardW} height={CARD_H - 24} style={styles.frame} pointerEvents="none">
          <Defs>
            <LinearGradient id={`rim-${hero.id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={tactical.goldBright} />
              <Stop offset="55%" stopColor={tactical.goldEdge} />
              <Stop offset="100%" stopColor={colors.primaryHover} />
            </LinearGradient>
            <LinearGradient id={`fill-${hero.id}`} x1="0" y1="0" x2="0" y2="1">
              {gradients.gunmetal.map((c, i) => (
                <Stop key={c + i} offset={`${(i / (gradients.gunmetal.length - 1)) * 100}%`} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Polygon points={chamferPoints(cardW, CARD_H - 24, 18, 1)} fill={`url(#fill-${hero.id})`} stroke={`url(#rim-${hero.id})`} strokeWidth={2} />
        </Svg>
        {/* Art breaks out of the top edge of the frame. */}
        {heroPopArt[hero.id] ? (
          // Transparent owner art pops out above the frame (3D break-out).
          <Animated.View style={[styles.popArt, { width: cardW + 20 }, artStyle]} pointerEvents="none">
            <Image source={heroPopArt[hero.id]} style={styles.popImg} contentFit="contain" />
          </Animated.View>
        ) : (
          <Animated.View style={[styles.art, artStyle]}>
            <HeroArtwork hero={hero} width={cardW - 28} height={CARD_H - 96} shape="banner" monogram={false} style={styles.artInner} />
          </Animated.View>
        )}
        <View style={[styles.info, { direction: isAr ? 'rtl' : 'ltr' }]}>
          <Text style={styles.name} numberOfLines={1}>
            {l(hero.name)} • <Text style={styles.title}>{l(hero.title)}</Text>
          </Text>
          <View style={styles.badges}>
            {label ? (
              <View style={styles.metaChip}>
                <Text style={styles.metaChipText}>{label}</Text>
              </View>
            ) : null}
            {hero.roles.map((r) => (
              <RoleBadge key={r} role={r} />
            ))}
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Animated 5-axis radar that morphs between heroes. */
function HeroRadar({ values, isAr }: { values: number[]; isAr: boolean }) {
  const reduceMotion = useReducedMotion();
  const from = useSharedValue(values);
  const to = useSharedValue(values);
  const t = useSharedValue(1);
  const last = useRef(values);

  useEffect(() => {
    from.value = last.current;
    to.value = values;
    last.current = values;
    t.value = 0;
    t.value = reduceMotion ? 1 : withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [values, from, to, t, reduceMotion]);

  const c = RADAR / 2;
  const animatedProps = useAnimatedProps(() => {
    const n = to.value.length;
    const pts: string[] = [];
    for (let i = 0; i < n; i++) {
      const v = (from.value[i] ?? 0) + ((to.value[i] ?? 0) - (from.value[i] ?? 0)) * t.value;
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const k = (Math.max(0, Math.min(100, v)) / 100) * RADAR_R;
      pts.push(`${i === 0 ? 'M' : 'L'}${(c + Math.cos(angle) * k).toFixed(1)} ${(c + Math.sin(angle) * k).toFixed(1)}`);
    }
    return { d: `${pts.join(' ')} Z` };
  });

  const n = RADAR_AXES.length;
  const rings = [0.33, 0.66, 1];
  return (
    <Svg width={RADAR + 60} height={RADAR + 24} viewBox={`-30 -12 ${RADAR + 60} ${RADAR + 24}`}>
      {rings.map((k) => (
        <Polygon
          key={k}
          points={RADAR_AXES.map((_, i) => radarPoint(i, n, 100 * k, RADAR_R, c, c).join(',')).join(' ')}
          fill="none"
          stroke={tactical.steel}
          strokeWidth={1}
        />
      ))}
      {RADAR_AXES.map((axis, i) => {
        const [x, y] = radarPoint(i, n, 100, RADAR_R, c, c);
        const [lx, ly] = radarPoint(i, n, 128, RADAR_R, c, c);
        return [
          <Line key={`l${axis}`} x1={c} y1={c} x2={x} y2={y} stroke={tactical.steel} strokeWidth={1} />,
          <SvgText key={`t${axis}`} x={lx} y={ly + 4} fill={colors.textSecondary} fontSize={10} textAnchor="middle" fontFamily={fontFamilyFor('cairo', '700')}>
            {isAr ? RADAR_LABELS[axis].ar : RADAR_LABELS[axis].en}
          </SvgText>,
        ];
      })}
      <AnimatedPath animatedProps={animatedProps} fill={colors.goldMuted} stroke={tactical.goldBright} strokeWidth={2} />
      <Circle cx={c} cy={c} r={2.5} fill={tactical.goldBright} />
    </Svg>
  );
}

/**
 * Kinetic hero showcase: snapping 3D carousel of the top meta heroes with layered "META" typography,
 * break-out art and an animated radar from the editorial ratings (no invented stats).
 */
export function KineticHeroShowcase() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const { width } = useWindowDimensions();
  const featured = useFeaturedHeroes(8);
  const showcase = useHeroesByIds(SHOWCASE_HERO_IDS);
  const version = useCurrentGameVersion();
  const cardW = Math.min(300, width - 96);
  const step = cardW + GAP;
  const scrollX = useSharedValue(0);
  const [active, setActive] = useState(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  // Owner-picked heroes with pop-out art first (in the given order), else the top meta heroes.
  const heroes = useMemo(() => {
    const picked = SHOWCASE_HERO_IDS.map((id) => (showcase.data ?? []).find((h) => h.id === id)).filter((h): h is Hero => Boolean(h));
    return picked.length ? picked : (featured.data ?? []);
  }, [showcase.data, featured.data]);
  const hero = heroes[Math.min(active, heroes.length - 1)];
  const radarValues = useMemo(() => (hero ? heroRadarValues(hero) : [0, 0, 0, 0, 0]), [hero]);
  const full = hasFullRadar(radarValues);
  const numeric = useMemo(() => radarValues.map((v) => v ?? 0), [radarValues]);

  if (featured.isPending && showcase.isPending) return <SkeletonBlock height={CARD_H + 180} rounded={radius.xl} />;
  if (featured.isError && showcase.isError) return <ErrorState onRetry={() => void featured.refetch()} />;
  if (!hero) return null;

  return (
    <View style={styles.wrap}>
      <SectionHeader
        title={isAr ? 'أبطال الميتا' : 'Meta heroes'}
        subtitle={isAr ? 'اسحب عشان تشوف الباقي' : 'Swipe to browse'}
        actionLabel={isAr ? 'الكل' : 'All'}
        onAction={() => router.push('/heroes')}
      />
      {/* Fixed LTR track so the snap offsets are the same in Arabic and English. */}
      <View style={styles.ltr}>
        <Animated.FlatList
          data={heroes}
          keyExtractor={(h) => h.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          disableIntervalMomentum
          contentContainerStyle={{ paddingHorizontal: (width - 32 - cardW) / 2, paddingTop: 22 }}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.x / step))}
          renderItem={({ item, index }) => <ShowcaseCard hero={item} index={index} cardW={cardW} scrollX={scrollX} isAr={isAr} />}
        />
      </View>

      <View style={styles.statsRow}>
        <View style={styles.radarBox}>
          <HeroRadar values={numeric} isAr={isAr} />
          {!full ? <Text style={styles.note}>{isAr ? 'التقييم التحريري الكامل جاي قريب' : 'Full editorial ratings coming soon'}</Text> : null}
        </View>
        <View style={styles.side}>
          <Text style={styles.sideName} numberOfLines={1}>
            {l(hero.name)}
          </Text>
          <Text style={styles.sideTitle} numberOfLines={2}>
            {l(hero.title)}
          </Text>
          <Text style={styles.source}>
            {hero.dataSource === 'editorial' ? (isAr ? 'تحرير MOBA PRO' : 'MOBA PRO editorial') : isAr ? 'داتا مرجعية' : 'Reference data'}
            {version.data?.id ? ` • ${version.data.id}` : ''}
          </Text>
          <View style={styles.dots}>
            {heroes.map((h, i) => (
              <View key={h.id} style={[styles.dot, i === active && styles.dotOn]} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  ltr: { direction: 'ltr', marginHorizontal: -spacing.lg },
  card: { justifyContent: 'flex-end', overflow: 'visible' },
  frame: { position: 'absolute', left: 0, bottom: 0 },
  kineticType: { position: 'absolute', top: -14, left: -40, right: -40, alignItems: 'center' },
  kineticText: { color: colors.text, fontSize: 64, lineHeight: 80, fontFamily: fontFamilyFor('rajdhani', '700'), letterSpacing: 2 },
  art: { position: 'absolute', top: -18, left: 14, right: 14, alignItems: 'center' },
  artInner: { borderRadius: radius.lg },
  popArt: { position: 'absolute', top: -54, left: -10, height: CARD_H - 40, alignItems: 'center' },
  popImg: { width: '100%', height: '100%' },
  info: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.xs },
  name: { color: tactical.goldBright, fontSize: fontSize.lg, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 28 },
  title: { color: colors.text, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '600') },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  metaChip: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderWidth: 1, borderColor: tactical.goldEdge, backgroundColor: tactical.gunmetalDeep },
  metaChipText: { color: tactical.goldBright, fontSize: fontSize.xs, fontFamily: fontFamilyFor('rajdhani', '700') },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderWidth: 1, borderColor: tactical.steel, backgroundColor: tactical.gunmetal },
  radarBox: { alignItems: 'center' },
  note: { color: colors.textMuted, fontSize: 10 },
  side: { flex: 1, gap: spacing.xs },
  sideName: { color: colors.text, fontSize: fontSize.lg, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 28 },
  sideTitle: { color: colors.textSecondary, fontSize: fontSize.sm },
  source: { color: colors.textMuted, fontSize: 10 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: spacing.xs },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: tactical.steel },
  dotOn: { width: 16, backgroundColor: tactical.goldBright },
});
