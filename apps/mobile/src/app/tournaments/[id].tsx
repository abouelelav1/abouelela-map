import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  getCaptainSide,
  groupMatchesByRound,
  isGroupsFormat,
  playoffMatches,
  todaysMatches,
  MAX_DISPUTE_REASON,
  MIN_DISPUTE_REASON,
  requiredWinsForBestOf,
  roundLabel,
  validateBestOfScore,
  isFull,
  scheduleMatches,
  tournamentTimeline,
  DETAIL_TABS,
  type DetailTab,
  type TournamentActionError,
  type TournamentMatchItem,
} from '@/domain/tournaments/rules';
import { GroupStage } from '@/features/tournaments/GroupStage';
import { MyMatchPanel } from '@/features/tournaments/MyMatchPanel';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  confirmMatchResult,
  disputeMatchResult,
  fetchTournamentDetail,
  registerForTournament,
  reportMatchResult,
  TournamentActionFailure,
  withdrawTournamentRegistration,
  type EvidenceFile,
} from '@/services/tournaments/tournamentService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';
import { analytics } from '@/services/analytics';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const ERROR_MESSAGES: Record<TournamentActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت لتنفيذ العملية.', en: 'Internet connection is required.' },
  signed_out: { ar: 'سجل دخولك أولاً للمشاركة في البطولات.', en: 'Please sign in first.' },
  verification_required: { ar: 'مطلوب توثيق حسابك الموسمي (90 يوم) قبل التسجيل.', en: 'Active 90-day player verification is required.' },
  roster_unverified: { ar: 'بعض لاعبي الفريق غير موثقين موسمياً. لازم كل التشكيلة الأساسية تكون موثقة.', en: 'All main team roster players must have active seasonal verification.' },
  registration_closed: { ar: 'التسجيل في هذه البطولة مغلق حالياً.', en: 'Registration is currently closed.' },
  tournament_full: { ar: 'اكتمل العدد الأقصى للمشاركين في البطولة.', en: 'This tournament is full.' },
  already_registered: { ar: 'أنت (أو أحد لاعبي الفريق) مسجل بالفعل في البطولة.', en: 'Already registered in this tournament.' },
  team_incomplete: { ar: 'الفريق يحتاج 5 لاعبين أساسيين على الأقل للتسجيل.', en: 'Your team needs at least 5 main players.' },
  upload_failed: { ar: 'فشل رفع لقطة الإثبات. تأكد أن حجمها أقل من 5 ميجا.', en: 'Failed to upload screenshot (max 5 MB).' },
  invalid_score: { ar: 'النتيجة غير مطابقة لنظام Best-of الخاص بالبطولة.', en: 'Score does not match the tournament Best-of format.' },
  not_allowed: { ar: 'ليس لديك صلاحية تنفيذ هذا الإجراء في هذه المباراة.', en: 'You are not allowed to perform this action.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مرة أخرى.', en: 'Something went wrong. Please try again.' },
};

type ActiveModal =
  | { kind: 'report'; match: TournamentMatchItem }
  | { kind: 'dispute'; match: TournamentMatchItem }
  | null;

type TabKey = DetailTab | 'groups';

export default function TournamentDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const tournamentId = typeof id === 'string' ? id : '';
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<TabKey>('overview');

  // Modal state for Reporting / Disputing a match
  const [modal, setModal] = useState<ActiveModal>(null);
  const [winnerSide, setWinnerSide] = useState<'a' | 'b'>('a');
  const [scoreA, setScoreA] = useState('1');
  const [scoreB, setScoreB] = useState('0');
  const [disputeReason, setDisputeReason] = useState('');
  const [evidence, setEvidence] = useState<EvidenceFile | null>(null);

  const detailQuery = useQuery({
    queryKey: ['tournaments', 'detail', tournamentId, userId],
    enabled: Boolean(tournamentId),
    queryFn: () => fetchTournamentDetail(tournamentId, userId),
  });

  const verificationQuery = useQuery({
    queryKey: ['verification', 'summary', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchPlayerVerification(userId),
  });

  const detail = detailQuery.data;
  const isVerified = verificationQuery.data?.effectiveStatus === 'approved';

  const participantById = useMemo(
    () => new Map((detail?.participants ?? []).map((p) => [p.registrationId, p])),
    [detail?.participants],
  );
  const rounds = useMemo(() => groupMatchesByRound(playoffMatches(detail?.matches ?? [])), [detail?.matches]);
  const groupsFormat = detail ? isGroupsFormat(detail.tournament) : false;
  const tabs: TabKey[] = groupsFormat ? ['overview', 'groups', 'bracket', 'schedule', 'players'] : [...DETAIL_TABS];

  const refreshAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['tournaments', 'detail', tournamentId] }),
      qc.invalidateQueries({ queryKey: ['tournaments', 'list'] }),
    ]);
  };

  const showError = (err: unknown) => {
    const code: TournamentActionError = err instanceof TournamentActionFailure ? err.code : 'unknown';
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERROR_MESSAGES[code]));
  };

  const handleRegister = async () => {
    if (!detail) return;
    if (!userId) {
      router.push('/auth/login' as Href);
      return;
    }
    if (!isVerified) {
      router.push('/account/verify' as Href);
      return;
    }
    const teamId = detail.tournament.teamSize === 5 ? selectedTeamId ?? detail.myCaptainedTeams[0]?.id ?? null : null;
    if (detail.tournament.teamSize === 5 && !teamId) {
      Alert.alert(
        tx({ ar: 'مطلوب فريق', en: 'Team required' }),
        tx({ ar: 'هذه البطولة لفرق 5v5. يجب أن تكون كابتن فريق لتسجيله.', en: 'This is a 5v5 tournament. You need to captain a team to register.' }),
      );
      return;
    }

    setBusy(true);
    try {
      await registerForTournament(detail.tournament.id, teamId);
      analytics.track({ name: 'tournament_registered', teamSize: detail.tournament.teamSize });
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshAll();
      Alert.alert(
        tx({ ar: 'تم التسجيل بنجاح!', en: 'Registered!' }),
        tx({ ar: 'تم تسجيلك في البطولة. تابع شاشة الجدول لمعرفة خصمك وموعد المباراة.', en: 'You are registered. Check the bracket once it goes live.' }),
      );
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    const regId = detail?.myRegistration?.registrationId;
    if (!regId) return;
    setBusy(true);
    try {
      await withdrawTournamentRegistration(regId);
      await refreshAll();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const openReportModal = (match: TournamentMatchItem) => {
    const wins = requiredWinsForBestOf(detail?.tournament.bestOf ?? 1);
    setWinnerSide('a');
    setScoreA(String(wins));
    setScoreB('0');
    setEvidence(null);
    setModal({ kind: 'report', match });
  };

  const openDisputeModal = (match: TournamentMatchItem) => {
    setDisputeReason('');
    setEvidence(null);
    setModal({ kind: 'dispute', match });
  };

  const pickEvidence = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(tx({ ar: 'إذن الصور مطلوب', en: 'Photo access required' }), tx({ ar: 'اسمح للتطبيق باختيار لقطة النتيجة من المعرض.', en: 'Allow photo access to upload match evidence.' }));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
      exif: false,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    setEvidence({ uri: asset.uri, mimeType: asset.mimeType });
  };

  const submitModal = async () => {
    if (!modal || !userId || !detail) return;

    if (modal.kind === 'report') {
      const a = Number(scoreA);
      const b = Number(scoreB);
      if (!validateBestOfScore(detail.tournament.bestOf, winnerSide, a, b)) {
        Alert.alert(tx({ ar: 'نتيجة غير صحيحة', en: 'Invalid score' }), tx(ERROR_MESSAGES.invalid_score));
        return;
      }
      if (!evidence) {
        Alert.alert(tx({ ar: 'صورة النتيجة مطلوبة', en: 'Screenshot required' }), tx({ ar: 'ارفع لقطة شاشة نهاية المباراة لتأكيد النتيجة.', en: 'Upload the end-of-match screenshot.' }));
        return;
      }
      const winnerId = winnerSide === 'a' ? modal.match.participantA : modal.match.participantB;
      if (!winnerId) return;

      setBusy(true);
      try {
        await reportMatchResult({
          userId,
          matchId: modal.match.id,
          winnerId,
          scoreA: a,
          scoreB: b,
          evidence,
        });
        setModal(null);
        await refreshAll();
        Alert.alert(tx({ ar: 'تم إرسال النتيجة', en: 'Result submitted' }), tx({ ar: 'في انتظار تأكيد الخصم أو اعتماد طاقم التحكيم.', en: 'Awaiting opponent confirmation.' }));
      } catch (e) {
        showError(e);
      } finally {
        setBusy(false);
      }
      return;
    }

    // Dispute flow
    if (disputeReason.trim().length < MIN_DISPUTE_REASON) {
      Alert.alert(
        tx({ ar: 'وضح سبب الاعتراض', en: 'Describe the issue' }),
        tx({ ar: `اكتب سبب الاعتراض (${MIN_DISPUTE_REASON} أحرف على الأقل).`, en: `Enter at least ${MIN_DISPUTE_REASON} characters.` }),
      );
      return;
    }

    setBusy(true);
    try {
      await disputeMatchResult({
        userId,
        matchId: modal.match.id,
        reason: disputeReason.slice(0, MAX_DISPUTE_REASON),
        evidence,
      });
      setModal(null);
      await refreshAll();
      Alert.alert(
        tx({ ar: 'تم فتح النزاع', en: 'Dispute opened' }),
        tx({ ar: 'تم تحويل المباراة إلى طاقم تحكيم MOBA PRO للفصل فيها.', en: 'The match has been escalated to MOBA PRO referees.' }),
      );
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmMatch = async (matchId: string) => {
    setBusy(true);
    try {
      await confirmMatchResult(matchId);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshAll();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const t = detail?.tournament;
  const myRegId = detail?.myRegistration?.registrationId ?? null;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={detailQuery.isRefetching}
              onRefresh={() => void detailQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={t ? (isAr ? t.title.ar : t.title.en) : isAr ? 'تفاصيل البطولة' : 'Tournament'}
            subtitle={t ? `${t.teamSize === 5 ? '5v5' : '1v1'} • BO${t.bestOf} • ${t.status}` : undefined}
          />

          {detailQuery.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : !detail || !t ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.muted}>{isAr ? 'البطولة غير موجودة أو تم حذفها.' : 'Tournament not found.'}</Text>
            </GradientCard>
          ) : (
            <>
              {/* Tabs */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
                {tabs.map((k) => {
                  const active = tab === k;
                  const label = {
                    overview: isAr ? 'نظرة عامة' : 'Overview',
                    groups: isAr ? 'المجموعات' : 'Groups',
                    bracket: groupsFormat ? (isAr ? 'الأدوار الإقصائية' : 'Playoffs') : isAr ? 'المواجهات' : 'Bracket',
                    schedule: isAr ? 'المواعيد' : 'Schedule',
                    players: isAr ? `المشاركين (${detail.participants.length})` : `Players (${detail.participants.length})`,
                  }[k];
                  return (
                    <Pressable
                      key={k}
                      onPress={() => setTab(k)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      style={[styles.tabBtn, active && styles.tabBtnActive]}
                    >
                      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {tab === 'overview' ? (
              <>
              {myRegId ? (
                <MyMatchPanel
                  tournamentId={tournamentId}
                  userId={userId}
                  isAr={isAr}
                  tx={tx}
                  opponentName={(rid) => (rid ? participantById.get(rid)?.label ?? null : null)}
                />
              ) : null}
              {todaysMatches(detail.matches, Date.now()).length ? (
                <GradientCard contentStyle={styles.block}>
                  <Text style={styles.todayTitle}>{isAr ? 'ماتشات اليوم • TODAY’S MATCHES' : 'Today’s matches'}</Text>
                  {todaysMatches(detail.matches, Date.now()).map((m) => (
                    <View key={m.id} style={styles.todayRow}>
                      <Text style={styles.todayTeam} numberOfLines={1}>{m.participantA ? participantById.get(m.participantA)?.label ?? '—' : '—'}</Text>
                      <Text numeric style={styles.todayMid}>
                        {m.status === 'completed' ? `${m.scoreA ?? 0} - ${m.scoreB ?? 0}` : new Date(m.scheduledAt!).toLocaleTimeString(isAr ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                      <Text style={[styles.todayTeam, { textAlign: 'right' }]} numberOfLines={1}>{m.participantB ? participantById.get(m.participantB)?.label ?? '—' : '—'}</Text>
                    </View>
                  ))}
                </GradientCard>
              ) : null}
              {/* Hero Summary */}
              <GradientCard variant="highlight" contentStyle={styles.block}>
                {t.prizePool ? (
                  <View style={styles.prizeBanner}>
                    <Award size={18} color={colors.goldHighlight} />
                    <Text style={styles.prizeText}>{isAr ? t.prizePool.ar : t.prizePool.en}</Text>
                  </View>
                ) : null}

                {t.description ? (
                  <Text style={styles.bodyText}>{isAr ? t.description.ar : t.description.en}</Text>
                ) : null}

                <View style={styles.statsRow}>
                  <View style={styles.statChip}>
                    <Users size={14} color={colors.primaryHover} />
                    <Text numeric style={styles.statText}>
                      {t.registeredCount}/{t.maxParticipants}
                    </Text>
                  </View>
                  <View style={styles.statChip}>
                    <Swords size={14} color={colors.goldHighlight} />
                    <Text numeric style={styles.statText}>BO{t.bestOf}</Text>
                  </View>
                  <View style={styles.statChip}>
                    <Trophy size={14} color={colors.success} />
                    <Text numeric style={styles.statText}>
                      {t.entryFeeEgp > 0 ? `${t.entryFeeEgp} EGP` : isAr ? 'مجاني' : 'Free'}
                    </Text>
                  </View>
                </View>

                {/* Registration / Verification Gate */}
                {t.status === 'registration' ? (
                  detail.myRegistration ? (
                    <View style={styles.registeredBox}>
                      <View style={styles.rowGap}>
                        <CheckCircle2 size={18} color={colors.success} />
                        <Text style={styles.registeredText}>
                          {isAr ? 'أنت مسجل في هذه البطولة' : 'You are registered'} ({detail.myRegistration.label})
                        </Text>
                      </View>
                      <Pressable onPress={() => void handleWithdraw()} disabled={busy} style={styles.withdrawBtn}>
                        <Text style={styles.withdrawText}>{isAr ? 'انسحاب' : 'Withdraw'}</Text>
                      </Pressable>
                    </View>
                  ) : !userId ? (
                    <GradientButton
                      label={isAr ? 'سجل الدخول للمشاركة' : 'Sign in to register'}
                      onPress={() => router.push('/auth/login' as Href)}
                    />
                  ) : !isVerified ? (
                    <View style={styles.verifyGate}>
                      <View style={styles.rowGap}>
                        <ShieldAlert size={18} color={colors.goldHighlight} />
                        <Text style={styles.verifyText}>
                          {isAr
                            ? 'يجب توثيق حسابك الموسمي (90 يوم) قبل التسجيل في البطولة.'
                            : 'Complete your 90-day seasonal verification to register.'}
                        </Text>
                      </View>
                      <GradientButton
                        label={isAr ? 'توثيق الحساب الآن' : 'Verify Account Now'}
                        variant="gold"
                        onPress={() => router.push('/account/verify' as Href)}
                      />
                    </View>
                  ) : (
                    <View style={styles.regActionBox}>
                      {t.teamSize === 5 ? (
                        detail.myCaptainedTeams.length > 0 ? (
                          <View style={styles.teamsWrap}>
                            <Text style={styles.smallLabel}>{isAr ? 'اختر فريقك:' : 'Select your team:'}</Text>
                            <View style={styles.chipsRow}>
                              {detail.myCaptainedTeams.map((team) => {
                                const active = (selectedTeamId ?? detail.myCaptainedTeams[0]?.id) === team.id;
                                return (
                                  <Pressable
                                    key={team.id}
                                    onPress={() => setSelectedTeamId(team.id)}
                                    style={[styles.teamChip, active && styles.teamChipActive]}
                                  >
                                    <Text style={styles.teamChipText}>[{team.tag}] {team.name}</Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        ) : (
                          <View style={{ gap: spacing.xs }}>
                            <Text style={styles.warnText}>
                              {isAr ? 'بطولة 5v5 تتطلب أن تكون كابتن فريق مكون من 5 لاعبين موثقين.' : '5v5 requires captaining a team with 5 verified players.'}
                            </Text>
                            <GradientButton
                              label={isAr ? 'إنشاء أو إدارة فريق 5v5' : 'Create / Manage 5v5 Team'}
                              onPress={() => router.push('/teams' as Href)}
                            />
                          </View>
                        )
                      ) : null}
                      <GradientButton
                        label={
                          isFull(t)
                            ? isAr ? 'اكتمل العدد — التسجيل اتقفل' : 'Full — registration closed'
                            : busy
                            ? isAr ? 'جاري التسجيل...' : 'Registering...'
                            : isAr ? 'تسجيل في البطولة' : 'Register for Tournament'
                        }
                        variant="gold"
                        disabled={busy || isFull(t)}
                        onPress={() => void handleRegister()}
                      />
                    </View>
                  )
                ) : null}
              </GradientCard>

              {t.rules ? (
                <GradientCard contentStyle={styles.block}>
                  <Text style={styles.sectionTitle}>{isAr ? 'القوانين' : 'Rules'}</Text>
                  <Text style={styles.bodyText}>{isAr ? t.rules.ar : t.rules.en}</Text>
                </GradientCard>
              ) : null}
              </>
              ) : null}

              {tab === 'groups' && detail ? (
                <GroupStage
                  tournamentId={tournamentId}
                  matches={detail.matches}
                  participants={detail.participants}
                  advance={detail.tournament.advancePerGroup ?? 2}
                  isAr={isAr}
                  myRegId={myRegId}
                />
              ) : null}

              {tab === 'bracket' ? (
              <>
              {/* Bracket Section */}
              <View style={styles.sectionHead}>
                <Swords size={18} color={colors.goldHighlight} />
                <Text style={styles.sectionTitle}>{isAr ? 'جدول المواجهات (Bracket)' : 'Tournament Bracket'}</Text>
              </View>

              {rounds.length === 0 ? (
                <GradientCard contentStyle={styles.centerBox}>
                  <ShieldCheck size={28} color={colors.textSecondary} />
                  <Text style={styles.muted}>
                    {isAr
                      ? 'سيظهر جدول المواجهات فور إغلاق التسجيل وتوليد الـ Bracket من الإدارة.'
                      : 'The bracket will appear once registration closes and matches are seeded.'}
                  </Text>
                </GradientCard>
              ) : (
                rounds.map((group) => (
                  <View key={group.round} style={styles.roundSection}>
                    <Text style={styles.roundTitle}>{roundLabel(group.round, rounds.length, isAr)}</Text>
                    {group.matches.map((m) => {
                      const labelA = m.participantA ? (participantById.get(m.participantA)?.label ?? 'Player A') : 'TBD';
                      const labelB = m.participantB ? (participantById.get(m.participantB)?.label ?? 'Player B') : 'TBD';
                      const mySide = getCaptainSide(m, myRegId);
                      const canReport = Boolean(mySide && m.status === 'ready');
                      const canConfirmOrDispute = Boolean(
                        mySide &&
                          m.status === 'awaiting_confirmation' &&
                          m.reportedByRegistration &&
                          m.reportedByRegistration !== myRegId,
                      );

                      return (
                        <GradientCard key={m.id} contentStyle={styles.matchCard}>
                          <View style={styles.matchTop}>
                            <Text numeric style={styles.matchNum}>
                              #{m.position + 1}
                            </Text>
                            <View
                              style={[
                                styles.statusTag,
                                m.status === 'disputed' && styles.tagDanger,
                                m.status === 'completed' && styles.tagWin,
                                m.status === 'awaiting_confirmation' && styles.tagGold,
                              ]}
                            >
                              <Text style={styles.statusTagText}>{m.isBye ? 'BYE' : m.status}</Text>
                            </View>
                          </View>

                          <View style={styles.teamLine}>
                            <Text
                              style={[styles.teamLabel, m.winnerId === m.participantA && styles.winnerText]}
                              numberOfLines={1}
                            >
                              {labelA}
                            </Text>
                            <Text numeric style={styles.scoreNum}>{m.scoreA ?? '—'}</Text>
                          </View>
                          <View style={styles.divider} />
                          <View style={styles.teamLine}>
                            <Text
                              style={[styles.teamLabel, m.winnerId === m.participantB && styles.winnerText]}
                              numberOfLines={1}
                            >
                              {labelB}
                            </Text>
                            <Text numeric style={styles.scoreNum}>{m.scoreB ?? '—'}</Text>
                          </View>

                          {canReport ? (
                            <View style={styles.matchActions}>
                              <GradientButton
                                label={isAr ? 'تسليم النتيجة + صورة الإثبات' : 'Report Match Result'}
                                onPress={() => openReportModal(m)}
                              />
                            </View>
                          ) : null}

                          {canConfirmOrDispute ? (
                            <View style={styles.dualActions}>
                              <Pressable
                                onPress={() => void handleConfirmMatch(m.id)}
                                disabled={busy}
                                style={[styles.smallActionBtn, styles.confirmBtn]}
                              >
                                <CheckCircle2 size={14} color={colors.text} />
                                <Text style={styles.smallActionText}>{isAr ? 'تأكيد النتيجة' : 'Confirm'}</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => openDisputeModal(m)}
                                disabled={busy}
                                style={[styles.smallActionBtn, styles.disputeBtn]}
                              >
                                <AlertTriangle size={14} color={colors.danger} />
                                <Text style={[styles.smallActionText, { color: colors.danger }]}>
                                  {isAr ? 'اعتراض / نزاع' : 'Dispute'}
                                </Text>
                              </Pressable>
                            </View>
                          ) : null}

                          {m.status === 'disputed' ? (
                            <Text style={styles.disputeNotice}>
                              {isAr ? 'النزاع قيد المراجعة من طاقم تحكيم MOBA PRO.' : 'Dispute under review by MOBA PRO referees.'}
                            </Text>
                          ) : null}
                        </GradientCard>
                      );
                    })}
                  </View>
                ))
              )}

              </>
              ) : null}

              {tab === 'schedule' ? (
                <>
                  <GradientCard contentStyle={styles.block}>
                    <Text style={styles.sectionTitle}>{isAr ? 'مواعيد البطولة' : 'Key dates'}</Text>
                    {tournamentTimeline(t, Date.now()).map((step) => (
                      <View key={step.key} style={styles.timelineRow}>
                        <View style={[styles.timelineDot, step.done && styles.timelineDotDone]} />
                        <Text style={[styles.timelineLabel, step.done && styles.timelineDone]}>
                          {{ opens: isAr ? 'فتح التسجيل' : 'Registration opens', closes: isAr ? 'قفل التسجيل' : 'Registration closes', starts: isAr ? 'بداية البطولة' : 'Tournament starts' }[step.key]}
                        </Text>
                        <Text numeric style={styles.timelineDate}>
                          {new Date(step.at).toLocaleString(isAr ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                    ))}
                  </GradientCard>
                  <GradientCard contentStyle={styles.block}>
                    <Text style={styles.sectionTitle}>{isAr ? 'جدول الماتشات' : 'Match schedule'}</Text>
                    {scheduleMatches(detail.matches).length === 0 ? (
                      <Text style={styles.muted}>{isAr ? 'الجدول هيظهر بعد ما الأدمن يعمل المواجهات.' : 'The schedule appears once the bracket is generated.'}</Text>
                    ) : (
                      scheduleMatches(detail.matches).map((m) => {
                        const name = (rid: string | null) => detail.participants.find((p) => p.registrationId === rid)?.label ?? (isAr ? 'لسه' : 'TBD');
                        return (
                          <View key={m.id} style={styles.scheduleRow}>
                            <Text numeric style={styles.scheduleRound}>R{m.round}</Text>
                            <Text style={styles.scheduleTeams} numberOfLines={1}>
                              {name(m.participantA)} vs {name(m.participantB)}
                            </Text>
                            <Text numeric style={styles.scheduleTime}>
                              {m.scheduledAt
                                ? new Date(m.scheduledAt).toLocaleString(isAr ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                                : m.status === 'completed'
                                  ? `${m.scoreA ?? 0}-${m.scoreB ?? 0}`
                                  : isAr
                                    ? 'بدون معاد'
                                    : 'No time set'}
                            </Text>
                          </View>
                        );
                      })
                    )}
                  </GradientCard>
                </>
              ) : null}

              {/* Registered Roster List */}
              {tab === 'players' && detail.participants.length === 0 ? (
                <GradientCard contentStyle={styles.centerBox}>
                  <Text style={styles.muted}>{isAr ? 'لسه محدش سجّل.' : 'Nobody has registered yet.'}</Text>
                </GradientCard>
              ) : null}
              {tab === 'players' && detail.participants.length > 0 ? (
                <GradientCard contentStyle={styles.block}>
                  <Text style={styles.sectionTitle}>
                    {isAr ? `المشاركون المسجلون (${detail.participants.length})` : `Registered (${detail.participants.length})`}
                  </Text>
                  <View style={styles.chipsRow}>
                    {detail.participants.map((p, idx) => (
                      <View key={p.registrationId} style={styles.playerPill}>
                        <Text numeric style={styles.seedNum}>#{p.seed ?? idx + 1}</Text>
                        <Text style={styles.playerName}>{p.label}</Text>
                      </View>
                    ))}
                  </View>
                </GradientCard>
              ) : null}
            </>
          )}
        </ScrollView>

        {/* Report / Dispute Modal */}
        <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={() => setModal(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>
                  {modal?.kind === 'report'
                    ? isAr ? 'تسليم نتيجة المباراة' : 'Report Match Result'
                    : isAr ? 'فتح نزاع تحكيمي' : 'Open Match Dispute'}
                </Text>
                <Pressable onPress={() => setModal(null)} hitSlop={8}>
                  <X size={20} color={colors.textSecondary} />
                </Pressable>
              </View>

              {modal?.kind === 'report' ? (
                <>
                  <Text style={styles.smallLabel}>{isAr ? 'اختر الفائز:' : 'Select Winner:'}</Text>
                  <View style={styles.dualActions}>
                    <Pressable
                      onPress={() => {
                        setWinnerSide('a');
                        setScoreA(String(requiredWinsForBestOf(t?.bestOf ?? 1)));
                      }}
                      style={[styles.teamChip, winnerSide === 'a' && styles.teamChipActive, styles.flex]}
                    >
                      <Text style={styles.teamChipText} numberOfLines={1}>
                        {modal.match.participantA ? (participantById.get(modal.match.participantA)?.label ?? 'Side A') : 'Side A'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setWinnerSide('b');
                        setScoreB(String(requiredWinsForBestOf(t?.bestOf ?? 1)));
                      }}
                      style={[styles.teamChip, winnerSide === 'b' && styles.teamChipActive, styles.flex]}
                    >
                      <Text style={styles.teamChipText} numberOfLines={1}>
                        {modal.match.participantB ? (participantById.get(modal.match.participantB)?.label ?? 'Side B') : 'Side B'}
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.dualActions}>
                    <View style={styles.flex}>
                      <Text style={styles.smallLabel}>{isAr ? 'نقاط الطرف A' : 'Score A'}</Text>
                      <TextInput
                        value={scoreA}
                        onChangeText={setScoreA}
                        keyboardType="number-pad"
                        style={styles.input}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.smallLabel}>{isAr ? 'نقاط الطرف B' : 'Score B'}</Text>
                      <TextInput
                        value={scoreB}
                        onChangeText={setScoreB}
                        keyboardType="number-pad"
                        style={styles.input}
                      />
                    </View>
                  </View>
                </>
              ) : (
                <View>
                  <Text style={styles.smallLabel}>{isAr ? 'سبب الاعتراض:' : 'Dispute Reason:'}</Text>
                  <TextInput
                    value={disputeReason}
                    onChangeText={setDisputeReason}
                    multiline
                    numberOfLines={3}
                    placeholder={isAr ? 'اشرح المشكلة بوضوح للتحكيم...' : 'Explain the issue clearly for referees...'}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.textArea]}
                  />
                </View>
              )}

              <Pressable onPress={() => void pickEvidence()} style={styles.pickBtn}>
                <Camera size={18} color={colors.goldHighlight} />
                <Text style={styles.pickBtnText}>
                  {evidence
                    ? isAr ? 'تغيير لقطة الإثبات' : 'Change Screenshot'
                    : isAr ? 'اختيار لقطة شاشة النتيجة' : 'Pick Match Screenshot'}
                </Text>
              </Pressable>

              {evidence ? (
                <Image source={{ uri: evidence.uri }} style={styles.evidencePreview} contentFit="contain" />
              ) : null}

              <GradientButton
                label={busy ? (isAr ? 'جاري الإرسال...' : 'Submitting...') : isAr ? 'إرسال واعتماد' : 'Submit'}
                variant={modal?.kind === 'report' ? 'gold' : 'primary'}
                disabled={busy}
                onPress={() => void submitModal()}
              />
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border, direction: 'ltr' },
  todayTeam: { flex: 1, color: colors.text, fontSize: fontSize.sm },
  todayTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  todayMid: { minWidth: 64, textAlign: 'center', color: colors.goldHighlight, fontSize: fontSize.sm },
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  block: { padding: spacing.lg, gap: spacing.md },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  prizeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.4)',
  },
  prizeText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  bodyText: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.65)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  registeredBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successMuted,
    borderWidth: 1,
    borderColor: colors.success,
  },
  rowGap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  registeredText: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  withdrawBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerMuted,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  withdrawText: { color: colors.danger, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  verifyGate: { gap: spacing.sm },
  verifyText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  regActionBox: { gap: spacing.sm },
  teamsWrap: { gap: spacing.xs },
  smallLabel: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  warnText: { color: colors.warning, fontSize: fontSize.xs, textAlign: 'left' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  teamChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  teamChipActive: { borderColor: colors.goldHighlight, backgroundColor: colors.primaryMuted },
  teamChipText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  tabsRow: { flexDirection: 'row', gap: spacing.xs },
  tabBtn: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.chip },
  tabBtnActive: { borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  tabText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  tabTextActive: { color: colors.goldHighlight },
  timelineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  timelineDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.textMuted },
  timelineDotDone: { borderColor: colors.success, backgroundColor: colors.success },
  timelineLabel: { flex: 1, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  timelineDone: { color: colors.textSecondary },
  timelineDate: { color: colors.textSecondary, fontSize: fontSize.xs },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 36, borderBottomWidth: 1, borderBottomColor: colors.border },
  scheduleRound: { color: colors.goldHighlight, fontSize: fontSize.xs, width: 28 },
  scheduleTeams: { flex: 1, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  scheduleTime: { color: colors.textSecondary, fontSize: fontSize.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  roundSection: { gap: spacing.sm },
  roundTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.black, textAlign: 'left' },
  matchCard: { padding: spacing.md, gap: spacing.xs },
  matchTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  matchNum: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  statusTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
  },
  tagDanger: { backgroundColor: colors.dangerMuted },
  tagWin: { backgroundColor: colors.successMuted },
  tagGold: { backgroundColor: colors.goldMuted },
  statusTagText: { color: colors.text, fontSize: 10, fontWeight: fontWeight.bold },
  teamLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  teamLabel: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, textAlign: 'left' },
  winnerText: { color: colors.goldHighlight, fontWeight: fontWeight.black },
  scoreNum: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, minWidth: 24, textAlign: 'center' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  matchActions: { marginTop: spacing.sm },
  dualActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  smallActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  confirmBtn: { backgroundColor: colors.successMuted, borderColor: colors.success },
  disputeBtn: { backgroundColor: colors.dangerMuted, borderColor: colors.danger },
  smallActionText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  disputeNotice: { color: colors.warning, fontSize: fontSize.xs, marginTop: 4, textAlign: 'left' },
  playerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  seedNum: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  playerName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.glowBorder,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
    marginTop: 4,
  },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.goldHighlight,
    backgroundColor: colors.background,
  },
  pickBtnText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  evidencePreview: { width: '100%', height: 150, borderRadius: radius.md, backgroundColor: colors.background },
});
