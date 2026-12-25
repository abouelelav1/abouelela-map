import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Award, Calendar, ChevronRight, Flame, Swords, Trophy, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  DEFAULT_TOURNAMENT_FILTERS,
  filterTournaments,
  isFull,
  type StatusFilter,
  type TournamentFilters,
  type TournamentStatus,
  type TournamentSummary,
} from '@/domain/tournaments/rules';
import { useLocale } from '@/hooks/useLocale';
import { useLiveTournaments } from '@/features/tournaments/useLiveTournaments';
import { fetchTournaments } from '@/services/tournaments/tournamentService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';


function formatShortDate(iso: string, isAr: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusMeta(status: TournamentStatus, isAr: boolean): { label: string; color: string; bg: string } {
  switch (status) {
    case 'in_progress':
      return { label: isAr ? 'جارية الآن' : 'LIVE', color: colors.danger, bg: colors.dangerMuted };
    case 'registration':
      return { label: isAr ? 'التسجيل مفتوح' : 'OPEN', color: colors.goldHighlight, bg: colors.goldMuted };
    case 'completed':
      return { label: isAr ? 'مكتملة' : 'COMPLETED', color: colors.success, bg: colors.successMuted };
    default:
      return { label: isAr ? 'ملغاة' : 'CANCELLED', color: colors.textSecondary, bg: colors.chip };
  }
}

export default function TournamentsListScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const [filters, setFilters] = useState<TournamentFilters>(DEFAULT_TOURNAMENT_FILTERS);
  const filter = filters.format;
  const setFilter = (format: TournamentFilters['format']) => setFilters((f) => ({ ...f, format }));
  const STATUS_CHIPS: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: isAr ? 'كل الحالات' : 'Any status' },
    { key: 'open', label: isAr ? 'التسجيل مفتوح' : 'Open' },
    { key: 'live', label: isAr ? 'شغالة' : 'Live' },
    { key: 'upcoming', label: isAr ? 'قريباً' : 'Upcoming' },
    { key: 'finished', label: isAr ? 'خلصت' : 'Finished' },
  ];

  useLiveTournaments();
  const query = useQuery({
    queryKey: ['tournaments', 'list'],
    queryFn: fetchTournaments,
  });

  const filtered = useMemo(() => filterTournaments(query.data ?? [], filters, Date.now()), [query.data, filters]);

  const liveCount = useMemo(() => (query.data ?? []).filter((t) => t.status === 'in_progress').length, [query.data]);
  const openCount = useMemo(() => (query.data ?? []).filter((t) => t.status === 'registration').length, [query.data]);

  const openDetail = (t: TournamentSummary) => {
    router.push(`/tournaments/${t.id}` as Href);
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'ساحة البطولات' : 'MOBA PRO Tournaments'}
            subtitle={isAr ? 'بطولات رسمية 1v1 و 5v5 وجداول مواجهات مباشرة' : 'Official 1v1 & 5v5 brackets & live match tracking'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroBanner}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.trophyWrap}>
                <Trophy size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'بطولات الموسم التنافسية' : 'Seasonal Competitive Arena'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'التسجيل يتطلب توثيق حسابك الموسمي (90 يوم) لضمان عدالة المنافسة.'
                    : 'Active 90-day player verification is required to join official brackets.'}
                </Text>
              </View>
            </View>
            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Flame size={14} color={colors.danger} />
                <Text numeric style={styles.kpiValue}>{liveCount}</Text>
                <Text style={styles.kpiLabel}>{isAr ? 'جارية الآن' : 'Live'}</Text>
              </View>
              <View style={styles.kpiBox}>
                <Swords size={14} color={colors.goldHighlight} />
                <Text numeric style={styles.kpiValue}>{openCount}</Text>
                <Text style={styles.kpiLabel}>{isAr ? 'مفتوحة للتسجيل' : 'Open'}</Text>
              </View>
            </View>
          </GradientCard>

          <View style={styles.filterRow}>
            {(
              [
                { key: 'all', label: isAr ? 'الكل' : 'All' },
                { key: '5', label: isAr ? 'فرق 5v5' : '5v5 Teams' },
                { key: '1', label: isAr ? 'فردي 1v1' : '1v1 Solo' },
              ] as const
            ).map((item) => {
              const active = filter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {STATUS_CHIPS.map((item) => {
              const active = filters.status === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilters((f) => ({ ...f, status: item.key }))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setFilters((f) => ({ ...f, seatsOnly: !f.seatsOnly }))}
              accessibilityRole="switch"
              accessibilityState={{ checked: filters.seatsOnly }}
              style={[styles.chip, filters.seatsOnly && styles.chipActive]}
            >
              <Text style={[styles.chipText, filters.seatsOnly && styles.chipTextActive]}>{isAr ? 'فيها أماكن' : 'Has seats'}</Text>
            </Pressable>
          </ScrollView>

          {query.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
              <Text style={styles.muted}>{isAr ? 'جاري تحميل البطولات...' : 'Loading tournaments...'}</Text>
            </View>
          ) : query.isError ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.errorText}>
                {isAr ? 'تعذر تحميل البطولات. تأكد من اتصالك بالإنترنت وحاول مجدداً.' : 'Could not load tournaments. Check your connection and retry.'}
              </Text>
              <Pressable onPress={() => void query.refetch()} style={styles.retryBtn}>
                <Text style={styles.retryText}>{isAr ? 'إعادة المحاولة' : 'Retry'}</Text>
              </Pressable>
            </GradientCard>
          ) : filtered.length === 0 ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Trophy size={32} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>
                {(query.data ?? []).length > 0
                  ? isAr
                    ? 'مفيش بطولات بالفلتر ده'
                    : 'No tournaments match these filters'
                  : isAr
                    ? 'لا توجد بطولات حالياً'
                    : 'No tournaments yet'}
              </Text>
              <Text style={styles.muted}>
                {isAr
                  ? 'سيتم الإعلان عن البطولات القادمة قريباً من إدارة MOBA PRO.'
                  : 'Upcoming tournaments will appear here as soon as they are published.'}
              </Text>
            </GradientCard>
          ) : (
            filtered.map((t, index) => {
              const meta = statusMeta(t.status, isAr);
              const prize = t.prizePool ? (isAr ? t.prizePool.ar : t.prizePool.en) : null;
              return (
                <Animated.View key={t.id} entering={FadeInDown.delay(index * 45).duration(260)}>
                  <Pressable onPress={() => openDetail(t)} style={({ pressed }) => [pressed && styles.pressed]}>
                    <GradientCard contentStyle={styles.card}>
                      <View style={styles.cardHead}>
                        <View style={styles.badgesRow}>
                          <View style={[styles.pill, { backgroundColor: meta.bg, borderColor: meta.color }]}>
                            <Text style={[styles.pillText, { color: meta.color }]}>{meta.label}</Text>
                          </View>
                          <View style={styles.formatPill}>
                            <Text numeric style={styles.formatText}>
                              {t.teamSize === 5 ? '5v5' : '1v1'} • BO{t.bestOf}
                            </Text>
                          </View>
                          {isFull(t) ? (
                            <View style={[styles.pill, styles.fullPill]}>
                              <Text style={[styles.pillText, styles.fullText]}>{isAr ? 'اكتمل العدد' : 'FULL'}</Text>
                            </View>
                          ) : null}
                        </View>
                        <ChevronRight size={18} color={colors.textSecondary} />
                      </View>

                      <Text style={styles.cardTitle}>{isAr ? t.title.ar : t.title.en}</Text>

                      {prize ? (
                        <View style={styles.prizeRow}>
                          <Award size={15} color={colors.goldHighlight} />
                          <Text style={styles.prizeText}>{prize}</Text>
                        </View>
                      ) : null}

                      <View style={styles.metaGrid}>
                        <View style={styles.metaItem}>
                          <Users size={14} color={colors.primaryHover} />
                          <Text numeric style={styles.metaText}>
                            {t.registeredCount} / {t.maxParticipants}
                          </Text>
                        </View>
                        <View style={styles.metaItem}>
                          <Calendar size={14} color={colors.textSecondary} />
                          <Text style={styles.metaText}>{formatShortDate(t.startsAt, isAr)}</Text>
                        </View>
                        <View style={styles.feePill}>
                          <Text numeric style={styles.feeText}>
                            {t.entryFeeEgp > 0 ? `${t.entryFeeEgp} EGP` : isAr ? 'مجاني' : 'FREE'}
                          </Text>
                        </View>
                      </View>
                    </GradientCard>
                  </Pressable>
                </Animated.View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  flex: { flex: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  heroBanner: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  trophyWrap: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  kpiRow: { flexDirection: 'row', gap: spacing.sm },
  kpiBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.65)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiValue: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black },
  kpiLabel: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  fullPill: { borderColor: colors.danger, backgroundColor: colors.dangerMuted },
  fullText: { color: colors.danger },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.goldMuted, borderColor: colors.goldHighlight },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.goldHighlight },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  errorText: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'center' },
  retryBtn: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.gold,
  },
  retryText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  card: { padding: spacing.lg, gap: spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1 },
  pillText: { fontSize: fontSize.xs, fontWeight: fontWeight.black },
  formatPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  formatText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  cardTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  prizeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prizeText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  metaGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  feePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.goldMuted,
  },
  feeText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
});
