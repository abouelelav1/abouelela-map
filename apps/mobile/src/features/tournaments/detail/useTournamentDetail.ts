import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { showDialog } from '@/lib/dialog';
import { DETAIL_TABS, scoresForWinner, groupMatchesByRound, isGroupsFormat, playoffMatches, MAX_DISPUTE_REASON, MIN_DISPUTE_REASON, requiredWinsForBestOf, validateBestOfScore, type DetailTab, type TournamentActionError, type TournamentMatchItem } from '@/domain/tournaments/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLiveTournaments } from '@/features/tournaments/useLiveTournaments';
import { useLocale } from '@/hooks/useLocale';
import { analytics } from '@/services/analytics';
import { confirmMatchResult, disputeMatchResult, fetchTournamentDetail, registerForTournament, reportMatchResult, TournamentActionFailure, withdrawTournamentRegistration, type EvidenceFile } from '@/services/tournaments/tournamentService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';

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

export type ActiveModal =
  | { kind: 'report'; match: TournamentMatchItem }
  | { kind: 'dispute'; match: TournamentMatchItem }
  | null;

export type TabKey = DetailTab | 'groups';

/** State, queries and actions of the tournament detail screen. */
export function useTournamentDetail(tournamentId: string) {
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

  useLiveTournaments(tournamentId);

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
    showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERROR_MESSAGES[code]));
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
      showDialog(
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
      showDialog(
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

  const chooseWinner = (side: 'a' | 'b') => {
    const next = scoresForWinner(detail?.tournament.bestOf ?? 1, side, Number(scoreA), Number(scoreB));
    setWinnerSide(side);
    setScoreA(String(next.a));
    setScoreB(String(next.b));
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
      showDialog(tx({ ar: 'إذن الصور مطلوب', en: 'Photo access required' }), tx({ ar: 'اسمح للتطبيق باختيار لقطة النتيجة من المعرض.', en: 'Allow photo access to upload match evidence.' }));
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
        showDialog(tx({ ar: 'نتيجة غير صحيحة', en: 'Invalid score' }), tx(ERROR_MESSAGES.invalid_score));
        return;
      }
      if (!evidence) {
        showDialog(tx({ ar: 'صورة النتيجة مطلوبة', en: 'Screenshot required' }), tx({ ar: 'ارفع لقطة شاشة نهاية المباراة لتأكيد النتيجة.', en: 'Upload the end-of-match screenshot.' }));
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
        showDialog(tx({ ar: 'تم إرسال النتيجة', en: 'Result submitted' }), tx({ ar: 'في انتظار تأكيد الخصم أو اعتماد طاقم التحكيم.', en: 'Awaiting opponent confirmation.' }));
      } catch (e) {
        showError(e);
      } finally {
        setBusy(false);
      }
      return;
    }

    // Dispute flow
    if (disputeReason.trim().length < MIN_DISPUTE_REASON) {
      showDialog(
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
      showDialog(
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

  const myRegId = detail?.myRegistration?.registrationId ?? null;

  return {
    tournamentId,
    isAr,
    tx,
    userId,
    selectedTeamId,
    setSelectedTeamId,
    busy,
    tab,
    setTab,
    modal,
    setModal,
    winnerSide,
    chooseWinner,
    scoreA,
    setScoreA,
    scoreB,
    setScoreB,
    disputeReason,
    setDisputeReason,
    evidence,
    detailQuery,
    detail,
    isVerified,
    verificationQuery,
    participantById,
    rounds,
    groupsFormat,
    tabs,
    handleRegister,
    handleWithdraw,
    openReportModal,
    openDisputeModal,
    pickEvidence,
    submitModal,
    handleConfirmMatch,
    myRegId,
  };
}

export type TournamentDetailController = ReturnType<typeof useTournamentDetail>;
