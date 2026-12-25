import type { Hero } from '@abouelela/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ban } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  ZoomIn,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgGradient,
  Path,
  Polygon,
  RadialGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { heroPopArt } from '@/assets/uiArt';
import { ErrorState, SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { HeroArtwork } from '@/components/ui/HeroArtwork';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { chamferPoints } from '@/components/ui/TacticalFrame';
import { useFeaturedHeroes, useHeroesByIds } from '@/db';
import { heroRadarValues, RADAR_AXES, RADAR_LABELS, radarPoint } from '@/domain/heroes/radar';
import { metaPicks, percent, type MetaPick } from '@/domain/official/meta';
import { useOfficialStatsBoard } from '@/features/hero/officialHooks';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { formatDate } from '@/lib/formatDate';
import { getCachedRemoteMedia } from '@/services/hybridMedia';
import { colors, fontSize, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AUTO_ADVANCE_MS = 8000;
const RADAR_BOX = 116;
const RADAR_R = 34;

/** Giant chrome "META" word with a layered glow, drawn in SVG so the metal gradient is real. */
function BackdropWord({ width }: { width: number }) {
  const h = 120;
  const fs = Math.min(112, width * 0.34);
  const font = fontFamilyFor('rajdhani', '700');
  return (
    <Svg width={width} height={h}>
      <Defs>
        <SvgGradient id="chrome" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.42" stopColor="#D9D6F2" />
          <Stop offset="0.5" stopColor="#8E86B8" />
          <Stop offset="0.62" stopColor="#E9E6FF" />
          <Stop offset="1" stopColor="#7B6FB0" />
        </SvgGradient>
      </Defs>
      {/* Soft violet glow: widening transparent strokes under the letters. */}
      {[18, 11, 6].map((w, i) => (
        <SvgText key={w} x={width / 2} y={h * 0.8} textAnchor="middle" fontSize={fs} fontFamily={font} fontStyle="italic" fill="none" stroke={colors.primaryHover} strokeOpacity={0.12 + i * 0.08} strokeWidth={w} strokeLinejoin="round">
          META
        </SvgText>
      ))}
      <SvgText x={width / 2} y={h * 0.8} textAnchor="middle" fontSize={fs} fontFamily={font} fontStyle="italic" fill="url(#chrome)" stroke="#2A2444" strokeWidth={1.5}>
        META
      </SvgText>
    </Svg>
  );
}

/** Slowly turning light rays + radial bloom behind the hero. */
function LightBloom({ size }: { size: number }) {
  const reduce = useReducedMotion();
  const spin = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    spin.value = withRepeat(withTiming(360, { duration: 40000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(spin);
  }, [reduce, spin]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const c = size / 2;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI * 2) / 12;
    const b = a + 0.09;
    return `${c},${c} ${c + Math.cos(a) * c},${c + Math.sin(a) * c} ${c + Math.cos(b) * c},${c + Math.sin(b) * c}`;
  });
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="bloom" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#B794F6" stopOpacity={0.55} />
            <Stop offset="0.45" stopColor={colors.primary} stopOpacity={0.22} />
            <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={c} cy={c} r={c} fill="url(#bloom)" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Svg width={size} height={size}>
          <G opacity={0.13}>
            {rays.map((p) => (
              <Polygon key={p} points={p} fill="#E9D5FF" />
            ))}
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Tactical panel shell: chamfered gunmetal with a gold edge. */
function Panel({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id="panelFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1B1830" stopOpacity={0.94} />
            <Stop offset="1" stopColor="#0C0B14" stopOpacity={0.94} />
          </SvgGradient>
        </Defs>
        <Polygon points={chamferPoints(width, height, 10, 0.75)} fill="url(#panelFill)" stroke={tactical.goldEdge} strokeOpacity={0.75} strokeWidth={1.2} />
      </Svg>
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}

/** Official win rate (all ranks, last 7 days) with a bar around the 50% line. */
function WinRatePanel({ pick, isAr }: { pick: MetaPick; isAr: boolean }) {
  // 45%–60% covers every hero, so differences stay visible.
  const x = (rate: number) => 2 + Math.max(0, Math.min(1, (rate - 0.45) / 0.15)) * 108;
  return (
    <Panel width={132} height={92}>
      <Text numeric style={styles.wrValue}>
        {percent(pick.winRate)}
      </Text>
      <Text style={styles.panelLabel}>{isAr ? 'نسبة الفوز' : 'Win rate'}</Text>
      <Svg width={112} height={14}>
        <Line x1={2} y1={7} x2={110} y2={7} stroke={tactical.steel} strokeWidth={4} />
        <Line x1={x(0.5)} y1={7} x2={x(pick.winRate)} y2={7} stroke={tactical.goldBright} strokeWidth={4} />
        <Line x1={x(0.5)} y1={1} x2={x(0.5)} y2={13} stroke={colors.text} strokeWidth={1.2} />
      </Svg>
      <Text style={styles.panelFoot} numberOfLines={1}>
        {isAr ? 'آخر 7 أيام • كل الرانكات' : 'Past 7 days • all ranks'}
      </Text>
    </Panel>
  );
}

/** Radar panel; labels are native Text (SVG text breaks Arabic letter joining). */
function RadarPanel({ values, isAr }: { values: (number | null)[]; isAr: boolean }) {
  const reduce = useReducedMotion();
  // Only the axes this hero is rated on: a missing rating is not a zero.
  const axes = RADAR_AXES.filter((_, i) => (values[i] ?? null) !== null);
  const numeric = values.filter((v): v is number => v !== null);
  const from = useSharedValue(numeric);
  const to = useSharedValue(numeric);
  const t = useSharedValue(1);
  const last = useRef(numeric);
  const key = numeric.join(',');
  useEffect(() => {
    const next = key.split(',').map(Number);
    from.value = last.current;
    to.value = next;
    last.current = next;
    t.value = 0;
    t.value = reduce ? 1 : withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [key, from, to, t, reduce]);

  const c = RADAR_BOX / 2;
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
  const n = axes.length;
  return (
    <Panel width={RADAR_BOX + 22} height={RADAR_BOX + 6}>
      <View style={{ width: RADAR_BOX, height: RADAR_BOX }}>
        <Svg width={RADAR_BOX} height={RADAR_BOX}>
          {[0.33, 0.66, 1].map((k) => (
            <Polygon key={k} points={axes.map((_, i) => radarPoint(i, n, 100 * k, RADAR_R, c, c).join(',')).join(' ')} fill={k === 1 ? 'rgba(245,158,11,0.05)' : 'none'} stroke={tactical.goldEdge} strokeOpacity={0.45} strokeWidth={1} />
          ))}
          {axes.map((axis, i) => {
            const [x, y] = radarPoint(i, n, 100, RADAR_R, c, c);
            return <Line key={axis} x1={c} y1={c} x2={x} y2={y} stroke={tactical.goldEdge} strokeOpacity={0.3} strokeWidth={1} />;
          })}
          <AnimatedPath animatedProps={animatedProps} fill="rgba(251,191,36,0.28)" stroke={tactical.goldBright} strokeWidth={1.6} />
        </Svg>
        {axes.map((axis, i) => {
          const [lx, ly] = radarPoint(i, n, 100, RADAR_R + 16, c, c);
          return (
            <Text key={axis} style={[styles.radarLabel, { left: lx - 30, top: ly - 8 }]} numberOfLines={1}>
              {isAr ? RADAR_LABELS[axis].ar : RADAR_LABELS[axis].en}
            </Text>
          );
        })}
      </View>
    </Panel>
  );
}

/** Small fanned card for the next heroes (tap to bring forward). */
function MiniCard({ hero, pick, rotate, onPress }: { hero: Hero; pick: MetaPick | undefined; rotate: number; onPress: () => void }) {
  const l = useLocalized();
  const gold = pick !== undefined && pick.rank <= 3;
  const w = 84;
  const h = 112;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={l(hero.name)} style={{ transform: [{ rotate: `${rotate}deg` }], marginHorizontal: 1 }}>
      <View style={{ width: w, height: h }}>
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          <Polygon points={chamferPoints(w, h, 8, 1)} fill="#12101E" stroke={gold ? tactical.goldBright : '#67E8F9'} strokeWidth={1.6} />
        </Svg>
        <View style={styles.miniArt}>
          {heroPopArt[hero.id] ? (
            <Image source={heroPopArt[hero.id]} style={styles.fill} contentFit="cover" contentPosition="top" />
          ) : (
            <ShowcaseArt hero={hero} width={w - 6} height={h - 34} />
          )}
          <LinearGradient colors={['rgba(18,16,30,0)', '#12101E']} style={styles.miniFade} />
        </View>
        <View style={styles.miniInfo}>
          <Text style={styles.miniName} numberOfLines={1}>
            {l(hero.name)}
          </Text>
          <View style={styles.miniRow}>
            {pick ? (
              <>
                <Text numeric style={[styles.miniTier, { color: gold ? tactical.goldBright : '#67E8F9' }]}>{`#${pick.rank}`}</Text>
                <Text numeric style={styles.miniWr}>
                  {percent(pick.winRate)}
                </Text>
              </>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** The hosted banner of a hero without cut-out art; offline, the bundled portrait. */
function ShowcaseArt({ hero, width, height }: { hero: Hero; width: number; height: number }) {
  const uri = getCachedRemoteMedia(`hero_banner:${hero.id}`)?.cdnUrl;
  const [failed, setFailed] = useState(false);
  return uri && !failed ? (
    <Image source={{ uri }} style={{ width, height }} contentFit="cover" contentPosition="top" transition={150} onError={() => setFailed(true)} accessible={false} />
  ) : (
    <HeroArtwork hero={hero} width={Math.min(width, height)} height={Math.min(width, height)} monogram={false} />
  );
}

const SHOWCASE_COUNT = 6;

/**
 * Meta heroes from the official numbers (all ranks, last 7 days): floating art over a forged card,
 * win-rate and radar panels, and the next heroes as fanned mini cards. Swipe or tap to change hero;
 * it also advances on its own. Offline it shows our stored meta heroes, without numbers.
 */
export function KineticHeroShowcase() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const stageW = width - spacing.lg * 2;
  const board = useOfficialStatsBoard(101, 7);
  const picks = useMemo(() => metaPicks(board.data ?? [], SHOWCASE_COUNT), [board.data]);
  const pickIds = useMemo(() => picks.map((p) => p.slug), [picks]);
  const featured = useFeaturedHeroes(SHOWCASE_COUNT);
  const showcase = useHeroesByIds(pickIds);
  const [active, setActive] = useState(0);
  const touched = useRef(0);

  const heroes = useMemo(() => {
    const picked = pickIds.map((id) => (showcase.data ?? []).find((h) => h.id === id)).filter((h): h is Hero => Boolean(h));
    return picked.length ? picked : (featured.data ?? []);
  }, [pickIds, showcase.data, featured.data]);
  const count = heroes.length;
  const hero = heroes[count ? active % count : 0];

  // Float + breathing glow.
  const float = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    float.value = withRepeat(withSequence(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) })), -1, false);
    return () => cancelAnimation(float);
  }, [reduce, float]);
  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * float.value }] }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: 0.82 + 0.18 * float.value }));

  // Auto-advance unless the player touched it in the last few seconds.
  useEffect(() => {
    if (reduce || count < 2) return;
    const id = setInterval(() => {
      if (Date.now() - touched.current > AUTO_ADVANCE_MS) setActive((a) => (a + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(id);
  }, [reduce, count]);

  const go = (delta: number) => {
    touched.current = Date.now();
    setActive((a) => (count ? (a + delta + count) % count : 0));
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < 40) return;
          // Swiping toward the reading start shows the next hero.
          const forward = isAr ? g.dx > 0 : g.dx < 0;
          go(forward ? 1 : -1);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAr, count],
  );

  // `isLoading`, not `isPending`: offline the board never starts, and the stored heroes show at once.
  if (featured.isPending || board.isLoading || (pickIds.length > 0 && showcase.isLoading)) return <SkeletonBlock height={560} rounded={18} />;
  if (featured.isError && !heroes.length) return <ErrorState onRetry={() => void featured.refetch()} />;
  if (!hero) return null;

  const pickOf = (id: string) => picks.find((p) => p.slug === id);
  const pick = pickOf(hero.id);
  const radar = heroRadarValues(hero);
  const rated = radar.filter((v) => v !== null).length;
  const cardW = Math.min(250, stageW * 0.68);
  const cardH = 300;
  const artSize = cardW * 1.22;
  const others = Array.from({ length: Math.min(3, Math.max(0, count - 1)) }, (_, i) => heroes[(active + 1 + i) % count]!).filter(Boolean);

  return (
    <View style={styles.wrap}>
      <SectionHeader
        title={isAr ? 'أبطال الميتا' : 'Meta heroes'}
        subtitle={isAr ? 'اسحب أو اختار بطل من تحت' : 'Swipe or pick a hero below'}
        actionLabel={isAr ? 'الكل' : 'All'}
        onAction={() => router.push('/heroes')}
      />

      {/* Fixed LTR stage so panels sit where the design puts them in both languages. */}
      <View style={[styles.stage, { width: stageW }]} {...pan.panHandlers}>
        <Animated.View key={`word-${hero.id}`} entering={reduce ? undefined : FadeIn.duration(500)} style={[styles.word, wordStyle]} pointerEvents="none">
          <BackdropWord width={stageW} />
        </Animated.View>

        <View style={[styles.bloom, { left: (stageW - 340) / 2 }]} pointerEvents="none">
          <LightBloom size={340} />
        </View>

        {/* Forged card frame */}
        <View style={[styles.cardFrame, { width: cardW, height: cardH, left: (stageW - cardW) / 2 }]}>
          <Svg width={cardW} height={cardH} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgGradient id="cardRim" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#A78BFA" />
                <Stop offset="0.45" stopColor={tactical.goldBright} />
                <Stop offset="1" stopColor={tactical.goldEdge} />
              </SvgGradient>
              <SvgGradient id="cardFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#2A2350" stopOpacity={0.55} />
                <Stop offset="0.55" stopColor="#15122A" stopOpacity={0.85} />
                <Stop offset="1" stopColor="#0B0A12" />
              </SvgGradient>
            </Defs>
            <Polygon points={chamferPoints(cardW, cardH, 22, 1.5)} fill="url(#cardFill)" stroke="url(#cardRim)" strokeWidth={2.5} />
            <Polygon points={chamferPoints(cardW, cardH, 22, 7)} fill="none" stroke="#FFFFFF" strokeOpacity={0.08} strokeWidth={1} />
          </Svg>
        </View>

        {heroPopArt[hero.id] ? null : (
          <Animated.View key={`card-${hero.id}`} entering={reduce ? undefined : FadeIn.duration(300)} style={[styles.cardArt, { width: cardW - 18, height: cardH - 18, left: (stageW - cardW) / 2 + 9 }]} pointerEvents="none">
            <ShowcaseArt hero={hero} width={cardW - 18} height={cardH - 18} />
          </Animated.View>
        )}

        {/* Hero art breaks out of the card top; one fixed square box keeps every hero the same size. */}
        <Animated.View style={[styles.art, { width: artSize, height: artSize, left: (stageW - artSize) / 2 }, floatStyle]} pointerEvents="none">
          <Animated.View key={`art-${hero.id}`} entering={reduce ? undefined : ZoomIn.duration(420)} style={styles.fill}>
            {heroPopArt[hero.id] ? (
              <Image source={heroPopArt[hero.id]} style={styles.fill} contentFit="contain" contentPosition="bottom" transition={150} />
            ) : null}
          </Animated.View>
        </Animated.View>

        {/* Name plate + badges (on top of the art's lower edge) */}
        <Pressable
          onPress={() => router.push({ pathname: '/hero/[id]', params: { id: hero.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${l(hero.name)}، ${l(hero.title)}`}
          style={[styles.plate, { width: cardW - 16, left: (stageW - cardW) / 2 + 8 }]}
        >
          <LinearGradient colors={['rgba(11,10,18,0)', 'rgba(11,10,18,0.92)', '#0B0A12']} style={styles.plateFade} />
          <Animated.View key={`plate-${hero.id}`} entering={reduce ? undefined : FadeInDown.duration(380)} style={styles.plateInner}>
            <View style={styles.nameBar}>
              <Text style={styles.plateName} numberOfLines={1}>
                <Text style={styles.plateHero}>{l(hero.name)}</Text>
                {'  •  '}
                {l(hero.title)}
              </Text>
            </View>
            <View style={styles.badgeRow}>
              <View style={styles.tierBadge}>
                <LinearGradient colors={[tactical.goldBright, colors.gold, '#B45309']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <Text numeric style={styles.tierBadgeText}>
                  {pick ? `META #${pick.rank}` : 'META'}
                </Text>
              </View>
              {pick ? (
                <View style={styles.patchChip}>
                  <Ban size={11} color={tactical.goldBright} />
                  <Text numeric style={styles.patchText} accessibilityLabel={`${isAr ? 'نسبة البان' : 'Ban rate'} ${percent(pick.banRate)}`}>
                    {percent(pick.banRate)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.hazard}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={styles.hazardBar} />
                ))}
              </View>
            </View>
          </Animated.View>
        </Pressable>

        {pick ? (
        <Animated.View key={`wr-${hero.id}`} entering={reduce ? undefined : FadeInLeft.duration(450).delay(120)} style={styles.leftPanel}>
          <WinRatePanel pick={pick} isAr={isAr} />
        </Animated.View>
        ) : null}
        {rated >= 3 ? (
        <Animated.View key={`rd-${hero.id}`} entering={reduce ? undefined : FadeInRight.duration(450).delay(120)} style={styles.rightPanel}>
          <RadarPanel values={radar} isAr={isAr} />
        </Animated.View>
        ) : null}
      </View>

      {others.length ? (
        <View style={styles.fan}>
          {others.map((h, i) => (
            <MiniCard key={h.id} hero={h} pick={pickOf(h.id)} rotate={(i - (others.length - 1) / 2) * 7} onPress={() => go(1 + i)} />
          ))}
        </View>
      ) : null}

      <View style={styles.footer}>
        <Text style={styles.source}>
          {pick && board.data?.[0] ? `${isAr ? 'المصدر:' : 'Source:'} mobilelegends.com${isAr ? '\u200F' : ''} • ${formatDate(board.data[0].syncedAt, isAr)}` : isAr ? 'بدون نت: آخر داتا محفوظة' : 'Offline: saved data'}
        </Text>
        <View style={styles.dots}>
          {heroes.map((h, i) => (
            <View key={h.id} style={[styles.dot, i === active % Math.max(1, count) && styles.dotOn]} />
          ))}
        </View>
      </View>
    </View>
  );
}

const STAGE_H = 470;

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  fill: { width: '100%', height: '100%' },
  stage: { height: STAGE_H, direction: 'ltr', alignSelf: 'center' },
  word: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  bloom: { position: 'absolute', top: 40 },
  cardFrame: { position: 'absolute', top: 140 },
  art: { position: 'absolute', top: 46 },
  cardArt: { position: 'absolute', top: 149, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  plate: { position: 'absolute', top: 140 + 300 - 104, height: 96, justifyContent: 'flex-end' },
  plateFade: { position: 'absolute', left: 0, right: 0, top: -30, bottom: 0 },
  plateInner: { gap: 6, paddingBottom: 6 },
  nameBar: {
    alignSelf: 'stretch',
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(251,191,36,0.55)',
    backgroundColor: 'rgba(42,35,80,0.55)',
  },
  plateName: { color: colors.text, fontSize: fontSize.md, fontFamily: fontFamilyFor('cairo', '700'), textAlign: 'center', writingDirection: 'rtl' },
  plateHero: { color: tactical.goldBright, fontFamily: fontFamilyFor('cairo', '800') },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  tierBadge: { paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden', transform: [{ skewX: '-12deg' }] },
  tierBadgeText: { color: '#1A1205', fontSize: fontSize.sm, fontFamily: fontFamilyFor('rajdhani', '700') },
  patchChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: 'rgba(167,139,250,0.6)', backgroundColor: 'rgba(11,10,18,0.85)' },
  patchText: { color: colors.text, fontSize: fontSize.sm, fontFamily: fontFamilyFor('rajdhani', '700') },
  hazard: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
  hazardBar: { width: 5, height: 12, backgroundColor: 'rgba(167,139,250,0.6)', transform: [{ skewX: '-25deg' }] },
  leftPanel: { position: 'absolute', left: 0, top: 210 },
  rightPanel: { position: 'absolute', right: 0, top: 96 },
  panelBody: { flex: 1, padding: 8, alignItems: 'center', justifyContent: 'center' },
  wrValue: { color: tactical.goldBright, fontSize: 22, fontFamily: fontFamilyFor('rajdhani', '700') },
  panelLabel: { color: colors.text, fontSize: 11, fontFamily: fontFamilyFor('cairo', '700') },
  panelFoot: { color: colors.textSecondary, fontSize: 9, writingDirection: 'rtl' },
  radarLabel: { position: 'absolute', width: 60, textAlign: 'center', color: colors.text, fontSize: 9, lineHeight: 14, fontFamily: fontFamilyFor('cairo', '700') },
  fan: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', paddingVertical: spacing.sm, direction: 'ltr' },
  miniArt: { position: 'absolute', top: 3, left: 3, right: 3, bottom: 34, overflow: 'hidden' },
  miniFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 24 },
  miniInfo: { position: 'absolute', left: 6, right: 6, bottom: 4 },
  miniName: { color: colors.text, fontSize: 12, fontFamily: fontFamilyFor('cairo', '800'), textAlign: 'center', lineHeight: 16 },
  miniRow: { flexDirection: 'row', justifyContent: 'space-between' },
  miniTier: { fontSize: 13, fontFamily: fontFamilyFor('rajdhani', '700') },
  miniWr: { color: colors.textSecondary, fontSize: 10, fontFamily: fontFamilyFor('rajdhani', '700') },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  source: { color: colors.textMuted, fontSize: 10 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: tactical.steel },
  dotOn: { width: 16, backgroundColor: tactical.goldBright },
});
