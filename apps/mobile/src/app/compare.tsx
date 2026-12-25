import type { Hero } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight, Plus, Swords } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { HeroPickerSheet } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { DataSourceBadge, EmptyState, ErrorState, RoleBadge, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { HeroAvatar } from '@/components/ui/HeroAvatar';
import { useAllCounters, useHero } from '@/db';
import { compareHeroes, type HeroComparison } from '@/domain/counters/compare';
import { officialEdge, percent } from '@/domain/official/meta';
import type { OfficialHeroStats } from '@/domain/official/stats';
import { useOfficialStats } from '@/features/hero/officialHooks';
import { formatDate } from '@/lib/formatDate';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const COLOR_A = colors.primaryHover;
const COLOR_B = colors.goldHighlight;

/** 2-hero comparison: mirrored stat bars, editorial head-to-head and verdict. */
export default function CompareScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ a?: string; b?: string }>();
  const [picking, setPicking] = useState<'a' | 'b' | null>(null);
  const heroA = useHero(params.a);
  const heroB = useHero(params.b);
  const counters = useAllCounters();
  const statsA = useOfficialStats(params.a || undefined, 101, 7);
  const statsB = useOfficialStats(params.b || undefined, 101, 7);
  const edge = officialEdge(statsA.data, statsB.data);

  const setHero = (slot: 'a' | 'b', id: string) => router.setParams({ [slot]: id });
  const swap = () => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    router.setParams({ a: params.b ?? '', b: params.a ?? '' });
  };

  const comparison = useMemo<HeroComparison | null>(
    () => (heroA.data && heroB.data && counters.data && heroA.data.id !== heroB.data.id ? compareHeroes(heroA.data, heroB.data, counters.data) : null),
    [heroA.data, heroB.data, counters.data],
  );

  const loading = (params.a && heroA.isPending) || (params.b && heroB.isPending) || counters.isPending;
  const failed = heroA.isError || heroB.isError || counters.isError;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={t('compare.title')} subtitle={t('compare.subtitle')} />

          <View style={styles.versus}>
            <Slot hero={heroA.data ?? null} color={COLOR_A} label={t('compare.pickA')} onPress={() => setPicking('a')} />
            <View style={styles.vsCol}>
              <LinearGradient colors={gradients.gold} style={styles.vs}>
                <Text numeric style={styles.vsText}>
                  {t('compare.vs')}
                </Text>
              </LinearGradient>
              {params.a && params.b ? (
                <Pressable onPress={swap} accessibilityRole="button" accessibilityLabel={t('compare.swap')} style={styles.swap}>
                  <ArrowLeftRight size={16} color={colors.text} />
                </Pressable>
              ) : null}
            </View>
            <Slot hero={heroB.data ?? null} color={COLOR_B} label={t('compare.pickB')} onPress={() => setPicking('b')} />
          </View>

          {loading ? (
            <SkeletonList count={3} accessibilityLabel={t('common.loading')} />
          ) : failed ? (
            <ErrorState onRetry={() => (void heroA.refetch(), void heroB.refetch(), void counters.refetch())} />
          ) : heroA.data && heroB.data && heroA.data.id === heroB.data.id ? (
            <EmptyState icon="copy-outline" title={t('compare.sameHero')} />
          ) : comparison && heroA.data && heroB.data ? (
            <Animated.View entering={FadeIn.duration(300)} style={styles.stack}>
              <Verdict comparison={comparison} a={heroA.data} b={heroB.data} edge={edge} />
              <OfficialCard a={statsA.data ?? null} b={statsB.data ?? null} loading={statsA.isLoading || statsB.isLoading} />
              {comparison.ratings.length ? <StatsCard comparison={comparison} /> : null}
              <Matchup comparison={comparison} a={heroA.data} b={heroB.data} edge={edge} />
              <Shared comparison={comparison} />
            </Animated.View>
          ) : (
            <EmptyState icon="git-compare-outline" title={t('compare.emptyTitle')} message={t('compare.emptyBody')} />
          )}
        </ScrollView>
      </SafeAreaView>

      <HeroPickerSheet
        visible={picking !== null}
        title={picking === 'b' ? t('compare.pickB') : t('compare.pickA')}
        onClose={() => setPicking(null)}
        selectedId={picking === 'a' ? params.a : params.b}
        disabledIds={new Set([picking === 'a' ? params.b : params.a].filter((x): x is string => Boolean(x)))}
        onSelect={(hero) => picking && setHero(picking, hero.id)}
      />
    </GradientBackground>
  );
}

function Slot({ hero, color, label, onPress }: { hero: Hero | null; color: string; label: string; onPress: () => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={hero ? `${l(hero.name)} — ${t('compare.change')}` : label} style={styles.slot}>
      {hero ? (
        <>
          <HeroAvatar hero={hero} size={92} ringColor={color} showRoleBadge />
          <Text style={styles.slotName} numberOfLines={1}>
            {l(hero.name)}
          </Text>
          <Text style={[styles.slotAction, { color }]}>{t('compare.change')}</Text>
        </>
      ) : (
        <>
          <View style={[styles.empty, { borderColor: `${color}88` }]}>
            <Plus size={30} color={color} />
          </View>
          <Text style={styles.slotName}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** The written matchup decides; without one, the official win-rate difference; without both, it says so. */
function Verdict({ comparison, a, b, edge }: { comparison: HeroComparison; a: Hero; b: Hero; edge: number | null }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const v = comparison.verdict;
  const official = v.kind === 'no_data' && edge !== null && edge !== 0 ? edge : null;
  const text =
    official !== null
      ? t('compare.verdict.official', { hero: l(official > 0 ? a.name : b.name), margin: percent(Math.abs(official)) })
      : v.kind === 'a_favoured'
      ? t('compare.verdict.a_favoured', { hero: l(a.name), margin: v.margin })
      : v.kind === 'b_favoured'
        ? t('compare.verdict.b_favoured', { hero: l(b.name), margin: v.margin })
        : t(`compare.verdict.${v.kind}`);
  const color = official !== null ? (official > 0 ? COLOR_A : COLOR_B) : v.kind === 'a_favoured' ? COLOR_A : v.kind === 'b_favoured' ? COLOR_B : colors.textSecondary;
  return (
    <GradientCard variant="highlight" contentStyle={styles.verdict}>
      <Swords size={20} color={color} />
      <Text style={[styles.verdictText, { color }]}>{text}</Text>
    </GradientCard>
  );
}

/** Win, pick and ban rates of both heroes from the official site (all ranks, last 7 days). */
function OfficialCard({ a, b, loading }: { a: OfficialHeroStats | null; b: OfficialHeroStats | null; loading: boolean }) {
  const { t, i18n } = useTranslation();
  if (loading) return <SkeletonList count={1} accessibilityLabel={t('common.loading')} />;
  if (!a || !b) return null;
  const rows = [
    { key: 'win', a: a.winRate, b: b.winRate },
    { key: 'pick', a: a.pickRate, b: b.pickRate },
    { key: 'ban', a: a.banRate, b: b.banRate },
  ] as const;
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.cardTitle}>{t('compare.official.title')}</Text>
      {rows.map((r) => (
        <View key={r.key} style={styles.officialRow} accessible accessibilityLabel={`${t(`compare.official.${r.key}`)}: ${percent(r.a)} / ${percent(r.b)}`}>
          <Text numeric style={[styles.officialValue, (r.a ?? 0) > (r.b ?? 0) && { color: COLOR_A }]}>
            {percent(r.a)}
          </Text>
          <Text style={styles.officialLabel}>{t(`compare.official.${r.key}`)}</Text>
          <Text numeric style={[styles.officialValue, (r.b ?? 0) > (r.a ?? 0) && { color: COLOR_B }]}>
            {percent(r.b)}
          </Text>
        </View>
      ))}
      <Text style={styles.source}>{t('compare.official.source', { date: formatDate(a.syncedAt, i18n.language === 'ar') })}</Text>
    </GradientCard>
  );
}

function StatsCard({ comparison }: { comparison: HeroComparison }) {
  const { t } = useTranslation();
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.cardTitle}>{t('compare.statsTitle')}</Text>
      {comparison.ratings.map((r) => (
        <View key={r.key} style={styles.statRow} accessible accessibilityLabel={`${t(`compare.ratings.${r.key}`)}: ${r.a} / ${r.b}`}>
          <Text numeric style={[styles.statValue, r.delta > 0 && { color: COLOR_A }]}>
            {r.a}
          </Text>
          <View style={styles.statBars}>
            <View style={[styles.half, styles.halfA]}>
              <View style={[styles.fill, { width: `${r.a}%`, backgroundColor: COLOR_A, opacity: r.delta >= 0 ? 1 : 0.45 }]} />
            </View>
            <View style={styles.half}>
              <View style={[styles.fill, { width: `${r.b}%`, backgroundColor: COLOR_B, opacity: r.delta <= 0 ? 1 : 0.45 }]} />
            </View>
          </View>
          <Text numeric style={[styles.statValue, r.delta < 0 && { color: COLOR_B }]}>
            {r.b}
          </Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            {t(`compare.ratings.${r.key}`)}
          </Text>
        </View>
      ))}
      <Text style={styles.cardTitle}>{t('compare.edgesTitle')}</Text>
      {comparison.edges.a.length === 0 && comparison.edges.b.length === 0 ? (
        <Text style={styles.muted}>{t('compare.noEdges')}</Text>
      ) : (
        <View style={styles.edges}>
          {comparison.edges.a.map((k) => (
            <View key={`a${k}`} style={[styles.edge, { borderColor: COLOR_A }]}>
              <Text style={[styles.edgeText, { color: COLOR_A }]}>{t(`compare.ratings.${k}`)}</Text>
            </View>
          ))}
          {comparison.edges.b.map((k) => (
            <View key={`b${k}`} style={[styles.edge, { borderColor: COLOR_B }]}>
              <Text style={[styles.edgeText, { color: COLOR_B }]}>{t(`compare.ratings.${k}`)}</Text>
            </View>
          ))}
        </View>
      )}
    </GradientCard>
  );
}

function Matchup({ comparison, a, b, edge }: { comparison: HeroComparison; a: Hero; b: Hero; edge: number | null }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const rows = [
    { entry: comparison.headToHead.aCountersB, winner: a, loser: b, color: COLOR_A },
    { entry: comparison.headToHead.bCountersA, winner: b, loser: a, color: COLOR_B },
  ].filter((r) => r.entry);
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.cardTitle}>{t('compare.matchupTitle')}</Text>
      {edge !== null ? <Text style={styles.body}>{t('compare.official.edge', { a: l((edge >= 0 ? a : b).name), b: l((edge >= 0 ? b : a).name), margin: percent(Math.abs(edge)) })}</Text> : null}
      {rows.length === 0 && edge !== null ? null : rows.length === 0 ? (
        <Text style={styles.muted}>{t('compare.noMatchup')}</Text>
      ) : (
        rows.map(({ entry, winner, loser, color }) =>
          entry ? (
            <View key={winner.id} style={styles.matchRow}>
              <View style={styles.matchHead}>
                <Text style={[styles.matchTitle, { color }]}>{t('compare.counters', { a: l(winner.name), b: l(loser.name) })}</Text>
                <Text numeric style={[styles.matchScore, { color }]}>
                  {entry.effectiveness}%
                </Text>
              </View>
              {entry.reason ? <Text style={styles.body}>{l(entry.reason)}</Text> : null}
              <DataSourceBadge source={entry.dataSource} gameVersionId={entry.gameVersionId} />
            </View>
          ) : null,
        )
      )}
    </GradientCard>
  );
}

function Shared({ comparison }: { comparison: HeroComparison }) {
  const { t } = useTranslation();
  const nothing = comparison.sharedRoles.length === 0 && comparison.sharedLanes.length === 0;
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.cardTitle}>{t('compare.shared')}</Text>
      {nothing ? (
        <Text style={styles.muted}>{t('compare.nothingShared')}</Text>
      ) : (
        <View style={styles.edges}>
          {comparison.sharedRoles.map((r) => (
            <RoleBadge key={r} role={r} size="md" />
          ))}
          {comparison.sharedLanes.map((lane) => (
            <View key={lane} style={[styles.edge, { borderColor: colors.border }]}>
              <Text style={styles.edgeText}>{t(`lanes.${lane}`)}</Text>
            </View>
          ))}
        </View>
      )}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  stack: { gap: spacing.lg },
  versus: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { flex: 1, alignItems: 'center', gap: spacing.xs },
  empty: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  slotName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'center' },
  slotAction: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  vsCol: { alignItems: 'center', gap: spacing.sm },
  vs: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  vsText: { color: colors.background, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  swap: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.border },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  verdictText: { flex: 1, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  card: { padding: spacing.lg, gap: spacing.md },
  cardTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  statValue: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, width: 28, textAlign: 'center' },
  statBars: { flex: 1, flexDirection: 'row', gap: 3, height: 10 },
  half: { flex: 1, backgroundColor: colors.chip, borderRadius: 5, overflow: 'hidden' },
  halfA: { transform: [{ scaleX: -1 }] },
  fill: { height: '100%', borderRadius: 5 },
  statLabel: { width: '100%', color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center', marginTop: -2 },
  officialRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  officialValue: { width: 84, color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'center' },
  officialLabel: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  source: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  edges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  edge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3, backgroundColor: colors.chip },
  edgeText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  matchRow: { gap: spacing.xs, paddingTop: spacing.xs },
  matchHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  matchTitle: { flex: 1, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  matchScore: { fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  body: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
});
