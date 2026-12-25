import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { CheckCircle2, Flame, Gift, Sparkles, Star, Target } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
    Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showDialog } from '@/lib/dialog';
import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  getMissionProgressPercent,
  getMissionState,
  sortMissionsForDisplay,
  summarizeMissionXp,
  type MissionActionError,
  type MissionCadence,
  type MissionWithProgress,
} from '@/domain/missions/rules';
import { missionGuide } from '@/domain/missions/guide';
import { useMissionGuideStore } from '@/stores/missionGuideStore';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  claimMissionReward,
  fetchMissionsWithProgress,
  MissionActionFailure,
  recordMissionEvent,
} from '@/services/missions/missionsService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const ERRORS: Record<MissionActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت لاستلام المكافأة.', en: 'Internet connection is required to claim XP.' },
  signed_out: { ar: 'سجل الدخول أولاً لحفظ تقدمك واستلام الـ XP.', en: 'Sign in first to track and claim XP.' },
  not_completed: { ar: 'المهمة لم تكتمل بعد.', en: 'Mission is not completed yet.' },
  already_claimed: { ar: 'تم استلام مكافأة هذه المهمة بالفعل في هذه الفترة.', en: 'Reward already claimed for this period.' },
  not_found: { ar: 'المهمة غير موجودة.', en: 'Mission not found.' },
  unknown: { ar: 'تعذر استلام المكافأة. حاول مرة أخرى.', en: 'Could not claim reward. Try again.' },
};

/** `claimingId` while every reward is being claimed. */
const ALL = 'all';

const TABS: readonly { key: MissionCadence; ar: string; en: string }[] = [
  { key: 'daily', ar: 'يومية', en: 'Daily' },
  { key: 'weekly', ar: 'أسبوعية', en: 'Weekly' },
  { key: 'season', ar: 'الموسم', en: 'Season' },
];

export default function MissionsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const follow = useMissionGuideStore((s) => s.follow);

  const [tab, setTab] = useState<MissionCadence>('daily');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const pingedRef = useRef<string | null>(null);

  const query = useQuery({
    queryKey: ['missions', 'list', userId],
    queryFn: () => fetchMissionsWithProgress(userId),
  });

  // Automatically log daily_login once per session when signed in.
  useEffect(() => {
    if (!userId || pingedRef.current === userId) return;
    pingedRef.current = userId;
    void recordMissionEvent('daily_login').then((bumped) => {
      if (bumped > 0) void qc.invalidateQueries({ queryKey: ['missions', 'list', userId] });
    });
  }, [userId, qc]);

  const loadFailed = query.isError && !query.data;
  const allMissions = useMemo(() => query.data ?? [], [query.data]);
  const summary = useMemo(() => summarizeMissionXp(allMissions), [allMissions]);
  const visibleMissions = useMemo(
    () => sortMissionsForDisplay(allMissions.filter((m) => m.cadence === tab)),
    [allMissions, tab],
  );

  /** Opens the mission's own screen; a reminder of what to do follows the player there. */
  const goDo = (m: MissionWithProgress) => {
    const href = missionGuide(m.eventKey)?.href;
    if (!href) return;
    if (!userId) {
      router.push('/auth/login' as Href);
      return;
    }
    follow(m.id);
    router.push(href as Href);
  };

  const handleClaim = async (missionId: string) => {
    if (!userId) {
      router.push('/auth/login' as Href);
      return;
    }
    setClaimingId(missionId);
    try {
      const gained = await claimMissionReward(missionId);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.invalidateQueries({ queryKey: ['missions', 'list'] });
      showDialog(
        tx({ ar: 'تم استلام المكافأة!', en: 'XP Claimed!' }),
        tx({ ar: `حصلت على +${gained} XP لحسابك في MOBA PRO.`, en: `You earned +${gained} XP on your MOBA PRO profile.` }),
      );
    } catch (e) {
      const code: MissionActionError = e instanceof MissionActionFailure ? e.code : 'unknown';
      showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
    } finally {
      setClaimingId(null);
    }
  };

  const claimable = allMissions.filter((m) => getMissionState(m) === 'claimable');
  /** One tap for every finished mission. Each is claimed on the server; one that fails does not stop the rest. */
  const handleClaimAll = async () => {
    setClaimingId(ALL);
    let xp = 0;
    let coins = 0;
    let claimed = 0;
    let failure: MissionActionError | null = null;
    for (const m of claimable) {
      try {
        xp += await claimMissionReward(m.id);
        coins += m.coinsReward;
        claimed += 1;
      } catch (e) {
        failure = e instanceof MissionActionFailure ? e.code : 'unknown';
      }
    }
    if (claimed > 0 && Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await qc.invalidateQueries({ queryKey: ['missions', 'list'] });
    setClaimingId(null);
    if (claimed === 0) {
      showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[failure ?? 'unknown']));
      return;
    }
    const got = `+${xp} XP${coins > 0 ? ` · +${coins} Coins` : ''}`;
    const left = claimable.length - claimed;
    showDialog(
      tx({ ar: 'تم استلام المكافآت!', en: 'Rewards claimed!' }),
      left > 0
        ? tx({ ar: `استلمت ${got}. فيه ${left} مااتستلمتش، جرّب تاني.`, en: `You got ${got}. ${left} could not be claimed, try again.` })
        : tx({ ar: `استلمت ${got}.`, en: `You got ${got}.` }),
    );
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
            title={isAr ? 'مهام الـ XP والموسم' : 'XP Missions & Season'}
            subtitle={isAr ? 'أنجز المهام اليومية والأسبوعية لرفع مستواك وفتح شارات الموسم' : 'Complete daily & weekly missions to level up your profile'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroTop}>
              <LinearGradient colors={gradients.gold} style={styles.starBadge}>
                <Sparkles size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'تقدم مهام الفترة الحالية' : 'Current Period Progress'}</Text>
                <Text style={styles.heroSub}>
                  {isAr ? 'نقاط XP ترفع مستوى حسابك وشاراتك التجميلية.' : 'Pure XP progression — unlocks profile levels & seasonal badges.'}
                </Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Star size={14} color={colors.goldHighlight} />
                <Text numeric style={styles.kpiVal}>{loadFailed ? '—' : `+${summary.claimedXp}`}</Text>
                <Text style={styles.kpiLbl}>XP</Text>
              </View>
              <View style={styles.kpiBox}>
                <Gift size={14} color={colors.success} />
                <Text numeric style={styles.kpiVal}>{loadFailed ? '—' : summary.claimableCount}</Text>
                <Text style={styles.kpiLbl}>{isAr ? 'جاهز للاستلام' : 'Claimable'}</Text>
              </View>
              <View style={styles.kpiBox}>
                <Flame size={14} color={colors.primaryHover} />
                <Text numeric style={styles.kpiVal}>{loadFailed ? '—' : `${summary.completedCount}/${allMissions.length}`}</Text>
                <Text style={styles.kpiLbl}>{isAr ? 'مكتمل' : 'Done'}</Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول لحفظ تقدمك واستلام الـ XP' : 'Sign in to earn & claim XP'}
                variant="gold"
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : null}
            {userId && claimable.length > 1 ? (
              <GradientButton
                label={claimingId === ALL ? (isAr ? 'جاري الاستلام...' : 'Claiming...') : isAr ? `استلم الكل (${claimable.length})` : `Claim all (${claimable.length})`}
                variant="gold"
                disabled={claimingId !== null}
                onPress={() => void handleClaimAll()}
              />
            ) : null}
          </GradientCard>

          {/* Cadence Tabs */}
          <View style={styles.tabRow}>
            {TABS.map((item) => {
              const active = tab === item.key;
              const readyInTab = allMissions.filter(
                (m) => m.cadence === item.key && getMissionState(m) === 'claimable',
              ).length;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {isAr ? item.ar : item.en}
                  </Text>
                  {readyInTab > 0 ? (
                    <View style={styles.dotBadge}>
                      <Text numeric style={styles.dotText}>{readyInTab}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          {query.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : loadFailed ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : visibleMissions.length === 0 ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Target size={30} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>{isAr ? 'لا توجد مهام في هذا القسم حالياً' : 'No missions in this tab yet'}</Text>
              <Text style={styles.muted}>
                {isAr ? 'سيتم تفعيل مهام جديدة من إدارة MOBA PRO قريباً.' : 'New missions will appear here once published.'}
              </Text>
            </GradientCard>
          ) : (
            visibleMissions.map((m, idx) => {
              const state = getMissionState(m);
              const pct = getMissionProgressPercent(m.progress, m.targetCount);
              const isClaiming = claimingId === m.id;
              const guide = missionGuide(m.eventKey);
              return (
                <Animated.View key={m.id} entering={FadeInDown.delay(idx * 45).duration(240)}>
                  <GradientCard contentStyle={styles.missionCard}>
                    <View style={styles.missionHead}>
                      <View style={styles.flex}>
                        <Text style={styles.missionTitle}>{isAr ? m.title.ar : m.title.en}</Text>
                        {m.description ? (
                          <Text style={styles.missionDesc}>{isAr ? m.description.ar : m.description.en}</Text>
                        ) : null}
                      </View>
                      <View style={styles.xpPill}>
                        <Text numeric style={styles.xpText}>
                          +{m.xpReward} XP{m.coinsReward > 0 ? ` · +${m.coinsReward} Coins` : ''}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.barRow}>
                      <View style={styles.track}>
                        <LinearGradient
                          colors={state === 'claimed' ? [colors.success, colors.success] : gradients.gold}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={[styles.fill, { width: `${Math.max(pct, pct > 0 ? 6 : 0)}%` }]}
                        />
                      </View>
                      <Text numeric style={styles.progText}>
                        {Math.min(m.progress, m.targetCount)} / {m.targetCount}
                      </Text>
                    </View>

                    {state === 'claimable' ? (
                      <GradientButton
                        label={
                          isClaiming
                            ? isAr ? 'جاري الاستلام...' : 'Claiming...'
                            : isAr
                              ? `استلام +${m.xpReward} XP${m.coinsReward > 0 ? ` و ${m.coinsReward} كوين` : ''}`
                              : `Collect +${m.xpReward} XP${m.coinsReward > 0 ? ` + ${m.coinsReward} coins` : ''}`
                        }
                        variant="gold"
                        disabled={claimingId !== null}
                        onPress={() => void handleClaim(m.id)}
                      />
                    ) : state === 'claimed' ? (
                      <View style={styles.claimedBadge}>
                        <CheckCircle2 size={15} color={colors.success} />
                        <Text style={styles.claimedText}>{isAr ? 'تم استلام المكافأة ✓' : 'Reward Claimed ✓'}</Text>
                      </View>
                    ) : (
                      <>
                        {guide ? <Text style={styles.steps}>{tx(guide.steps)}</Text> : null}
                        {guide?.href ? <GradientButton label={tx(guide.action)} variant="ghost" onPress={() => goDo(m)} /> : null}
                      </>
                    )}
                  </GradientCard>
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
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  starBadge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  kpiRow: { flexDirection: 'row', gap: spacing.xs },
  kpiBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.68)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiVal: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  kpiLbl: { color: colors.textSecondary, fontSize: 11, fontWeight: fontWeight.semibold },
  tabRow: { flexDirection: 'row', gap: spacing.xs },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: { backgroundColor: colors.goldMuted, borderColor: colors.goldHighlight },
  tabText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  tabTextActive: { color: colors.goldHighlight },
  dotBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: colors.goldHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  missionCard: { padding: spacing.lg, gap: spacing.sm },
  missionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  missionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  missionDesc: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  steps: { color: colors.goldHighlight, fontSize: fontSize.sm, textAlign: 'left' },
  xpPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
  },
  xpText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.chip, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  progText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, minWidth: 42, textAlign: 'right' },
  claimedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.successMuted,
    borderWidth: 1,
    borderColor: colors.success,
  },
  claimedText: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.black },
});
