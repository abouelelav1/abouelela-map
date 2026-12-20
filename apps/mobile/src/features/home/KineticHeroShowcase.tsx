import type { Hero } from '@abouelela/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Zap } from 'lucide-react-native';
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
  TSpan,
} from 'react-native-svg';

import { heroPopArt, SHOWCASE_HERO_IDS } from '@/assets/uiArt';
import { ErrorState, SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { HeroArtwork } from '@/components/ui/HeroArtwork';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { chamferPoints } from '@/components/ui/TacticalFrame';
import { useFeaturedHeroes, useHeroesByIds } from '@/db';
import { displayTier, hasFullRadar, heroRadarValues, RADAR_AXES, RADAR_LABELS, radarPoint, showcaseWord } from '@/domain/heroes/radar';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AUTO_ADVANCE_MS = 8000;
const RADAR_BOX = 116;
const RADAR_R = 34;

const ROLE_NAMES: Record<string, { ar: string; en: string }> = {
  tank: { ar: 'تانك', en: 'Tank' },
  fighter: { ar: 'فايتر', en: 'Fighter' },
  assassin: { ar: 'أساسن', en: 'Assassin' },
  mage: { ar: 'ميدج', en: 'Mage' },
  marksman: { ar: 'ماركسمان', en: 'Marksman' },
  support: { ar: 'ساپورت', en: 'Support' },
};

/** Giant chrome "META S+" word with a layered glow, drawn in SVG so the metal gradient is real. */
function BackdropWord({ lead, tier, width }: { lead: string; tier: string; width: number }) {
  const text = tier ? `${lead} ${tier}` : lead;
  const h = 120;
  const fs = Math.min(112, (width * 1.55) / Math.max(4, text.length));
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
        <SvgGradient id="tierGold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF1B8" />
          <Stop offset="0.5" stopColor={tactical.goldBright} />
          <Stop offset="1" stopColor="#B45309" />
        </SvgGradient>
      </Defs>
      {/* Soft violet glow: widening transparent strokes under the letters. */}
      {[18, 11, 6].map((w, i) => (
        <SvgText key={w} x={width / 2} y={h * 0.8} textAnchor="middle" fontSize={fs} fontFamily={font} fontStyle="italic" fill="none" stroke={colors.primaryHover} strokeOpacity={0.12 + i * 0.08} strokeWidth={w} strokeLinejoin="round">
          {text}
        </SvgText>
      ))}
      <SvgText x={width / 2} y={h * 0.8} textAnchor="middle" fontSize={fs} fontFamily={font} fontStyle="italic" fill="url(#chrome)" stroke="#2A2444" strokeWidth={1.5}>
        {lead}
        {tier ? <TSpan fill="url(#tierGold)">{` ${tier}`}</TSpan> : null}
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

/** Win-rate panel. No live source yet, so the slot is ready but shows a dash and "soon". */
function WinRatePanel({ hero, isAr }: { hero: Hero; isAr: boolean }) {
  const roles = hero.roles.map((r) => (isAr ? ROLE_NAMES[r]?.ar : ROLE_NAMES[r]?.en) ?? r).join(' / ');
  return (
    <Panel width={132} height={92}>
      <View style={styles.wrHead}>
        <Text numeric style={styles.wrValue}>
          —%
        </Text>
        <View style={styles.soon}>
          <View style={styles.soonDot} />
          <Text style={styles.soonText}>{isAr ? 'قريبًا' : 'Soon'}</Text>
        </View>
      </View>
      <Text style={styles.panelLabel}>{isAr ? 'نسبة الفوز' : 'Win rate'}</Text>
      <Svg width={112} height={20}>
        <Line x1={2} y1={16} x2={110} y2={16} stroke={tactical.steel} strokeDasharray="4 4" strokeWidth={1.2} />
        <Circle cx={110} cy={16} r={2.5} fill={tactical.steel} />
      </Svg>
      <Text style={styles.panelFoot} numberOfLines={1}>
        {isAr ? `الميتا الحالية • ${roles}` : `Current meta • ${roles}`}
      </Text>
    </Panel>
  );
}

/** Radar panel; labels are native Text (SVG text breaks Arabic letter joining). */
function RadarPanel({ values, isAr }: { values: (number | null)[]; isAr: boolean }) {
  const reduce = useReducedMotion();
  const numeric = values.map((v) => v ?? 0);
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
  const n = RADAR_AXES.length;
  return (
    <Panel width={RADAR_BOX + 22} height={RADAR_BOX + 6}>
      <View style={{ width: RADAR_BOX, height: RADAR_BOX }}>
        <Svg width={RADAR_BOX} height={RADAR_BOX}>
          {[0.33, 0.66, 1].map((k) => (
            <Polygon key={k} points={RADAR_AXES.map((_, i) => radarPoint(i, n, 100 * k, RADAR_R, c, c).join(',')).join(' ')} fill={k === 1 ? 'rgba(245,158,11,0.05)' : 'none'} stroke={tactical.goldEdge} strokeOpacity={0.45} strokeWidth={1} />
          ))}
          {RADAR_AXES.map((axis, i) => {
            const [x, y] = radarPoint(i, n, 100, RADAR_R, c, c);
            return <Line key={axis} x1={c} y1={c} x2={x} y2={y} stroke={tactical.goldEdge} strokeOpacity={0.3} strokeWidth={1} />;
          })}
          <AnimatedPath animatedProps={animatedProps} fill="rgba(251,191,36,0.28)" stroke={tactical.goldBright} strokeWidth={1.6} />
        </Svg>
        {RADAR_AXES.map((axis, i) => {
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
function MiniCard({ hero, rotate, onPress }: { hero: Hero; rotate: number; onPress: () => void }) {
  const l = useLocalized();
  const tier = displayTier(hero);
  const gold = tier === 'S+' || tier === 'S';
  const w = 84;
  const h = 112;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={l(hero.name)} style={{ transform: [{ rotate: `${rotate}deg` }], marginHorizontal: -6 }}>
      <View style={{ width: w, height: h }}>
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          <Polygon points={chamferPoints(w, h, 8, 1)} fill="#12101E" stroke={gold ? tactical.goldBright : '#67E8F9'} strokeWidth={1.6} />
        </Svg>
        <View style={styles.miniArt}>
          {heroPopArt[hero.id] ? (
            <Image source={heroPopArt[hero.id]} style={styles.fill} contentFit="cover" contentPosition="top" />
          ) : (
            <HeroArtwork hero={hero} width={w - 6} height={h - 34} shape="banner" monogram={false} />
          )}
          <LinearGradient colors={['rgba(18,16,30,0)', '#12101E']} style={styles.miniFade} />
        </View>
        <View style={styles.miniInfo}>
          <Text style={styles.miniName} numberOfLines={1}>
            {l(hero.name)}
          </Text>
          <View style={styles.miniRow}>
            {tier ? (
              <Text numeric style={[styles.miniTier, { color: gold ? tactical.goldBright : '#67E8F9' }]}>
                {tier}
              </Text>
            ) : null}
            <Text numeric style={styles.miniWr}>
              WR —
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * "META S+" broadcast showcase: chrome backdrop word with violet glow, floating hero art over a
 * forged card, win-rate and radar panels, and the next heroes as fanned mini cards. Swipe or tap
 * to change hero; it also advances on its own. Only real data is shown — empty slots say so.
 */
export function KineticHeroShowcase() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const stageW = width - spacing.lg * 2;
  const featured = useFeaturedHeroes(8);
  const showcase = useHeroesByIds(SHOWCASE_HERO_IDS);
  const [active, setActive] = useState(0);
  const touched = useRef(0);

  const heroes = useMemo(() => {
    const picked = SHOWCASE_HERO_IDS.map((id) => (showcase.data ?? []).find((h) => h.id === id)).filter((h): h is Hero => Boolean(h));
    return picked.length ? picked : (featured.data ?? []);
  }, [showcase.data, featured.data]);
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

  if (featured.isPending && showcase.isPending) return <SkeletonBlock height={560} rounded={18} />;
  if (featured.isError && showcase.isError) return <ErrorState onRetry={() => void featured.refetch()} />;
  if (!hero) return null;

  const word = showcaseWord(hero);
  const tier = displayTier(hero);
  const radar = heroRadarValues(hero);
  const full = hasFullRadar(radar);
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
          {word ? <BackdropWord lead={word.lead} tier={word.tier} width={stageW} /> : null}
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

        {/* Hero art breaks out of the card top; one fixed square box keeps every hero the same size. */}
        <Animated.View style={[styles.art, { width: artSize, height: artSize, left: (stageW - artSize) / 2 }, floatStyle]} pointerEvents="none">
          <Animated.View key={`art-${hero.id}`} entering={reduce ? undefined : ZoomIn.duration(420)} style={styles.fill}>
            {heroPopArt[hero.id] ? (
              <Image source={heroPopArt[hero.id]} style={styles.fill} contentFit="contain" contentPosition="bottom" transition={150} />
            ) : (
              <View style={styles.artFallback}>
                <HeroArtwork hero={hero} width={cardW - 24} height={cardW - 24} shape="banner" monogram={false} />
              </View>
            )}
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
              {tier || hero.isMeta ? (
                <View style={styles.tierBadge}>
                  <LinearGradient colors={[tactical.goldBright, colors.gold, '#B45309']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <Text numeric style={styles.tierBadgeText}>
                    {[tier, hero.isMeta ? 'META' : null].filter(Boolean).join(' ')}
                  </Text>
                </View>
              ) : null}
              <View style={styles.patchChip}>
                <Zap size={11} color={tactical.goldBright} fill={tactical.goldBright} />
                <Text numeric style={styles.patchText}>
                  {hero.gameVersionId}
                </Text>
              </View>
              <View style={styles.hazard}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={styles.hazardBar} />
                ))}
              </View>
            </View>
          </Animated.View>
        </Pressable>

        <Animated.View key={`wr-${hero.id}`} entering={reduce ? undefined : FadeInLeft.duration(450).delay(120)} style={styles.leftPanel}>
          <WinRatePanel hero={hero} isAr={isAr} />
        </Animated.View>
        <Animated.View key={`rd-${hero.id}`} entering={reduce ? undefined : FadeInRight.duration(450).delay(120)} style={styles.rightPanel}>
          <RadarPanel values={radar} isAr={isAr} />
        </Animated.View>
      </View>

      {!full ? <Text style={styles.note}>{isAr ? 'تقييم الرادار الكامل للبطل ده جاي قريب' : 'Full radar ratings for this hero are coming soon'}</Text> : null}

      {others.length ? (
        <View style={styles.fan}>
          {others.map((h, i) => (
            <MiniCard key={h.id} hero={h} rotate={(i - (others.length - 1) / 2) * 7} onPress={() => go(1 + i)} />
          ))}
        </View>
      ) : null}

      <View style={styles.footer}>
        <Text style={styles.source}>
          {hero.dataSource === 'editorial' ? (isAr ? 'تحرير MOBA PRO' : 'MOBA PRO editorial') : isAr ? 'داتا مرجعية' : 'Reference data'}
          {` • ${hero.gameVersionId}`}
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
  artFallback: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 40 },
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
  wrHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wrValue: { color: tactical.goldBright, fontSize: 22, fontFamily: fontFamilyFor('rajdhani', '700') },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  soonDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textMuted },
  soonText: { color: colors.textMuted, fontSize: 10 },
  panelLabel: { color: colors.text, fontSize: 11, fontFamily: fontFamilyFor('cairo', '700') },
  panelFoot: { color: colors.textSecondary, fontSize: 9, writingDirection: 'rtl' },
  radarLabel: { position: 'absolute', width: 60, textAlign: 'center', color: colors.text, fontSize: 9, lineHeight: 14, fontFamily: fontFamilyFor('cairo', '700') },
  note: { color: colors.textMuted, fontSize: 10, textAlign: 'center' },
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
