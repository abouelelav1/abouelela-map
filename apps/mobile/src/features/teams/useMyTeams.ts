import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { showDialog } from '@/lib/dialog';
import { normalizeInviteCode, validateCreateTeamInput, type TeamActionError, type TeamFormError } from '@/domain/teams/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { createTeam, fetchMyTeams, joinTeamByCode, TeamActionFailure } from '@/services/teams/teamsService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';

const FORM_ERRORS: Record<TeamFormError, { ar: string; en: string }> = {
  bad_name: { ar: 'اسم الفريق لازم يكون بين 3 و 32 حرف.', en: 'Team name must be 3–32 characters.' },
  bad_tag: { ar: 'تاج الفريق من 2 إلى 5 حروف إنجليزية أو أرقام (مثال: EGY).', en: 'Tag must be 2–5 uppercase letters/numbers (e.g. EGY).' },
  bad_description: { ar: 'الوصف طويل جداً (الحد الأقصى 280 حرف).', en: 'Description max length is 280 characters.' },
  bad_invite_code: { ar: 'كود الدعوة لازم يكون 10 حروف وأرقام.', en: 'Invite code must be 10 alphanumeric characters.' },
};

const ACTION_ERRORS: Record<TeamActionError, { ar: string; en: string }> = {
  posting_muted: { ar: 'النشر متوقف على حسابك مؤقتاً. التفاصيل في الإشعارات، وتقدر تكلم الدعم.', en: 'Posting is paused on your account. See your notifications or contact Support.' },
  posting_limit: { ar: 'وصلت لحد النشر النهارده. جرّب بكرة.', en: 'You reached the daily posting limit. Try again tomorrow.' },
  offline: { ar: 'محتاج اتصال بالإنترنت لتنفيذ العملية.', en: 'Internet connection is required.' },
  signed_out: { ar: 'سجل الدخول أولاً.', en: 'Please sign in first.' },
  verification_required: { ar: 'مطلوب توثيق حسابك الموسمي (90 يوم) لإنشاء فريق أو الانضمام.', en: 'Active 90-day verification is required.' },
  captain_limit: { ar: 'وصلت للحد الأقصى للفرق التي تقودها (3 فرق).', en: 'Captain limit reached (max 3 teams).' },
  name_or_tag_taken: { ar: 'اسم الفريق أو التاج مستخدم بالفعل. اختر اسماً آخر.', en: 'Team name or tag is already taken.' },
  invalid_invite: { ar: 'كود الدعوة غير صحيح أو منتهي.', en: 'Invalid invite code.' },
  already_member: { ar: 'أنت عضو في هذا الفريق بالفعل.', en: 'You are already a member of this team.' },
  team_full: { ar: 'الفريق مكتمل العدد حالياً.', en: 'This team is full.' },
  roster_locked: { ar: 'قائمة الفريق مقفلة بسبب مشاركته في بطولة جارية.', en: 'Roster is locked by an active tournament.' },
  captain_must_transfer: { ar: 'انقل القيادة لعضو آخر قبل مغادرة الفريق.', en: 'Transfer captaincy before leaving.' },
  not_allowed: { ar: 'هذا الإجراء متاح لكابتن الفريق فقط.', en: 'Captain permission required.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مرة أخرى.', en: 'Something went wrong. Please try again.' },
};

/** Queries, create / join forms and actions of the teams list. */
export function useMyTeams() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [modal, setModal] = useState<'create' | 'join' | null>(null);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [description, setDescription] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);

  const teamsQuery = useQuery({
    queryKey: ['teams', 'mine', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchMyTeams(userId),
  });

  const verificationQuery = useQuery({
    queryKey: ['verification', 'summary', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchPlayerVerification(userId),
  });

  const isVerified = verificationQuery.data?.effectiveStatus === 'approved';
  const teams = teamsQuery.data ?? [];

  const handleActionError = (err: unknown) => {
    const code: TeamActionError = err instanceof TeamActionFailure ? err.code : 'unknown';
    showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ACTION_ERRORS[code]));
  };

  const handleCreate = async () => {
    const check = validateCreateTeamInput({ name, tag, description });
    if (!check.ok) {
      showDialog(tx({ ar: 'راجع البيانات', en: 'Check details' }), tx(FORM_ERRORS[check.error]));
      return;
    }
    setBusy(true);
    try {
      const teamId = await createTeam(check.value);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModal(null);
      setName('');
      setTag('');
      setDescription('');
      await qc.invalidateQueries({ queryKey: ['teams'] });
      router.push(`/teams/${teamId}` as Href);
    } catch (e) {
      handleActionError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    const check = normalizeInviteCode(inviteCode);
    if (!check.ok) {
      showDialog(tx({ ar: 'كود غير صالح', en: 'Invalid code' }), tx(FORM_ERRORS[check.error]));
      return;
    }
    setBusy(true);
    try {
      const teamId = await joinTeamByCode(check.code);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModal(null);
      setInviteCode('');
      await qc.invalidateQueries({ queryKey: ['teams'] });
      router.push(`/teams/${teamId}` as Href);
    } catch (e) {
      handleActionError(e);
    } finally {
      setBusy(false);
    }
  };

  return {
    isAr,
    userId,
    modal,
    setModal,
    name,
    setName,
    tag,
    setTag,
    description,
    setDescription,
    inviteCode,
    setInviteCode,
    busy,
    teamsQuery,
    isVerified,
    verificationQuery,
    teams,
    handleCreate,
    handleJoin,
  };
}

export type MyTeamsController = ReturnType<typeof useMyTeams>;
