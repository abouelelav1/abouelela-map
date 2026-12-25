import type { HeroRole } from '@abouelela/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { showDialog } from '@/lib/dialog';
import { filterLfgPosts, LFG_LIMITS, validateCreateLfgInput, type LfgActionError, type LfgFormError, type LfgKind, type LfgLanguage, type LfgRank } from '@/domain/lfg/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { closeLfgPost, createLfgPost, fetchCaptainedTeamsForLfg, fetchLfgPosts, LfgActionFailure } from '@/services/lfg/lfgService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';

const FORM_ERRORS: Record<LfgFormError, { ar: string; en: string }> = {
  team_required: { ar: 'اختر الفريق الذي تبحث له عن لاعبين.', en: 'Select the team you are recruiting for.' },
  bad_roles: { ar: 'اختر من 1 إلى 5 رولات.', en: 'Select between 1 and 5 roles.' },
  bad_rank: { ar: 'اختر الرتبة الحالية.', en: 'Select a valid rank.' },
  bad_min_matches: { ar: 'الحد الأدنى للمباريات يجب أن يكون رقماً صحيحاً.', en: 'Minimum matches must be a valid number.' },
  bad_languages: { ar: 'اختر لغة تواصل واحدة على الأقل.', en: 'Select at least one language.' },
  bad_note: { ar: 'الملاحظة طويلة جداً (الحد الأقصى 280 حرف).', en: 'Note exceeds 280 characters.' },
};

const ACTION_ERRORS: Record<LfgActionError, { ar: string; en: string }> = {
  posting_muted: { ar: 'النشر متوقف على حسابك مؤقتاً. التفاصيل في الإشعارات، وتقدر تكلم الدعم.', en: 'Posting is paused on your account. See your notifications or contact Support.' },
  posting_limit: { ar: 'وصلت لحد النشر النهارده. جرّب بكرة.', en: 'You reached the daily posting limit. Try again tomorrow.' },
  offline: { ar: 'محتاج اتصال بالإنترنت.', en: 'Internet connection required.' },
  signed_out: { ar: 'سجل الدخول أولاً لاستعراض ونشر إعلانات البحث.', en: 'Please sign in first.' },
  verification_required: { ar: 'لازم توثّق حسابك عشان تنزل إعلان.', en: 'Verify your account to post.' },
  captain_only: { ar: 'كابتن الفريق فقط يمكنه نشر إعلان باسم الفريق.', en: 'Only the team captain can post for a team.' },
  post_limit_reached: { ar: 'وصلت للحد الأقصى (3 إعلانات نشطة). أغلق إعلاناً قديماً أولاً.', en: 'Active post limit reached (3). Close an old post first.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مرة أخرى.', en: 'Something went wrong. Please try again.' },
};

/** Filters, form state, queries and actions of the LFG screen. */
export function useLfg() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  // Filters
  const [kindFilter, setKindFilter] = useState<'all' | LfgKind>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | HeroRole>('all');
  const [minRankFilter, setMinRankFilter] = useState<'all' | LfgRank>('all');

  // Create Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [kind, setKind] = useState<LfgKind>('player_looking_for_team');
  const [teamId, setTeamId] = useState<string | null>(null);
  const [roles, setRoles] = useState<HeroRole[]>(['fighter']);
  const [rank, setRank] = useState<LfgRank>('mythic');
  const [minMatches, setMinMatches] = useState('0');
  const [languages, setLanguages] = useState<LfgLanguage[]>(['ar']);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const postsQuery = useQuery({
    queryKey: ['lfg', 'posts', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchLfgPosts(userId),
  });

  const teamsQuery = useQuery({
    queryKey: ['lfg', 'captain-teams', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchCaptainedTeamsForLfg(userId),
  });

  const verificationQuery = useQuery({
    queryKey: ['verification', 'summary', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchPlayerVerification(userId),
  });

  const isVerified = verificationQuery.data?.effectiveStatus === 'approved';
  const captainedTeams = teamsQuery.data ?? [];

  const filteredPosts = useMemo(
    () =>
      filterLfgPosts(postsQuery.data ?? [], {
        kind: kindFilter,
        role: roleFilter,
        minRank: minRankFilter,
      }),
    [postsQuery.data, kindFilter, roleFilter, minRankFilter],
  );

  const showError = (err: unknown) => {
    const code: LfgActionError = err instanceof LfgActionFailure ? err.code : 'unknown';
    showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ACTION_ERRORS[code]));
  };

  const toggleRole = (r: HeroRole) => {
    setRoles((prev) => {
      if (prev.includes(r)) return prev.filter((item) => item !== r);
      if (prev.length >= LFG_LIMITS.maxRoles) return prev;
      return [...prev, r];
    });
  };

  const toggleLanguage = (l: LfgLanguage) => {
    setLanguages((prev) => {
      if (prev.includes(l)) return prev.length > 1 ? prev.filter((x) => x !== l) : prev;
      return [...prev, l];
    });
  };

  const handlePublish = async () => {
    if (!userId) return;
    const chosenTeam = kind === 'team_looking_for_player' ? teamId ?? captainedTeams[0]?.id ?? null : null;
    const parsed = validateCreateLfgInput({
      kind,
      teamId: chosenTeam,
      roles,
      rank,
      minTotalMatches: Number(minMatches || '0'),
      languages,
      note,
    });
    if (!parsed.ok) {
      showDialog(tx({ ar: 'راجع البيانات', en: 'Check details' }), tx(FORM_ERRORS[parsed.error]));
      return;
    }

    setBusy(true);
    try {
      await createLfgPost(userId, parsed.value);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModalOpen(false);
      setNote('');
      await qc.invalidateQueries({ queryKey: ['lfg', 'posts'] });
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleClosePost = (postId: string) => {
    showDialog(
      tx({ ar: 'إغلاق الإعلان', en: 'Close post' }),
      tx({ ar: 'الإعلان هيختفي، واللي مستني ردك هيوصله إنه اتقفل.', en: 'The post disappears and whoever is waiting is told.' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'إغلاق', en: 'Close' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void closeLfgPost(postId)
              .then(() => qc.invalidateQueries({ queryKey: ['lfg', 'posts'] }))
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  return {
    isAr,
    tx,
    userId,
    kindFilter,
    setKindFilter,
    roleFilter,
    setRoleFilter,
    minRankFilter,
    setMinRankFilter,
    modalOpen,
    setModalOpen,
    kind,
    setKind,
    teamId,
    setTeamId,
    roles,
    rank,
    setRank,
    minMatches,
    setMinMatches,
    languages,
    note,
    setNote,
    busy,
    postsQuery,
    isVerified,
    verificationQuery,
    captainedTeams,
    filteredPosts,
    toggleRole,
    toggleLanguage,
    handlePublish,
    handleClosePost,
  };
}

export type LfgController = ReturnType<typeof useLfg>;
