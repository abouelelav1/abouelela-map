import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { showDialog } from '@/lib/dialog';
import { countVerifiedMainPlayers, type TeamActionError } from '@/domain/teams/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { disbandTeam, fetchTeamDetail, leaveTeam, regenerateTeamInvite, removeTeamMember, TeamActionFailure, transferTeamCaptain } from '@/services/teams/teamsService';

const ERRORS: Record<TeamActionError, { ar: string; en: string }> = {
  posting_muted: { ar: 'النشر متوقف على حسابك مؤقتاً. التفاصيل في الإشعارات، وتقدر تكلم الدعم.', en: 'Posting is paused on your account. See your notifications or contact Support.' },
  posting_limit: { ar: 'وصلت لحد النشر النهارده. جرّب بكرة.', en: 'You reached the daily posting limit. Try again tomorrow.' },
  offline: { ar: 'محتاج اتصال بالإنترنت.', en: 'Internet connection required.' },
  signed_out: { ar: 'سجل الدخول أولاً.', en: 'Sign in required.' },
  verification_required: { ar: 'مطلوب توثيق موسمي نشط.', en: 'Active seasonal verification required.' },
  captain_limit: { ar: 'وصلت للحد الأقصى للفرق.', en: 'Captain team limit reached.' },
  name_or_tag_taken: { ar: 'الاسم أو التاج محجوز.', en: 'Name or tag already taken.' },
  invalid_invite: { ar: 'كود الدعوة غير صحيح.', en: 'Invalid invite code.' },
  already_member: { ar: 'عضو بالفعل.', en: 'Already a member.' },
  team_full: { ar: 'الفريق مكتمل.', en: 'Team is full.' },
  roster_locked: { ar: 'الفريق مسجل في بطولة جارية ولا يمكن تعديل التشكيلة الآن.', en: 'Roster is locked by an active tournament.' },
  captain_must_transfer: { ar: 'انقل القيادة لعضو آخر قبل المغادرة.', en: 'Transfer captaincy before leaving.' },
  not_allowed: { ar: 'غير مسموح بهذا الإجراء.', en: 'Not allowed.' },
  unknown: { ar: 'حدث خطأ غير متوقع.', en: 'Unexpected error.' },
};

/** Query and captain / member actions of the team screen. */
export function useTeamDetail(teamId: string) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['teams', 'detail', teamId],
    enabled: Boolean(teamId),
    queryFn: () => fetchTeamDetail(teamId),
  });

  const team = query.data;
  const isCaptain = Boolean(userId && team?.captainId === userId);
  const isMember = Boolean(userId && team?.members.some((m) => m.userId === userId));
  const verifiedMainCount = team ? countVerifiedMainPlayers(team.members) : 0;
  const readyFor5v5 = verifiedMainCount >= 5;

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['teams', 'detail', teamId] }),
      qc.invalidateQueries({ queryKey: ['teams', 'mine'] }),
    ]);
  };

  const showError = (err: unknown) => {
    const code: TeamActionError = err instanceof TeamActionFailure ? err.code : 'unknown';
    showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
  };

  const copyCode = async () => {
    if (!team?.inviteCode) return;
    await Clipboard.setStringAsync(team.inviteCode);
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    showDialog(
      tx({ ar: 'تم نسخ الكود', en: 'Invite code copied' }),
      tx({ ar: `شارك الكود ${team.inviteCode} مع زملائك للانضمام.`, en: `Share ${team.inviteCode} with your teammates.` }),
    );
  };

  const handleRegenerate = async () => {
    if (!team) return;
    setBusy(true);
    try {
      await regenerateTeamInvite(team.id);
      await refresh();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = (memberId: string, memberName: string) => {
    if (!team) return;
    showDialog(
      tx({ ar: 'إزالة لاعب', en: 'Remove player' }),
      tx({ ar: `هل تريد إزالة ${memberName} من الفريق؟`, en: `Remove ${memberName} from the team?` }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'إزالة', en: 'Remove' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void removeTeamMember(team.id, memberId)
              .then(refresh)
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  const handleTransfer = (memberId: string, memberName: string) => {
    if (!team) return;
    showDialog(
      tx({ ar: 'نقل القيادة', en: 'Transfer captaincy' }),
      tx({ ar: `نقل قيادة الفريق إلى ${memberName}؟`, en: `Make ${memberName} the new team captain?` }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'تأكيد', en: 'Confirm' }),
          onPress: () => {
            setBusy(true);
            void transferTeamCaptain(team.id, memberId)
              .then(refresh)
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  const handleLeave = () => {
    if (!team) return;
    showDialog(
      tx({ ar: 'مغادرة الفريق', en: 'Leave team' }),
      tx({ ar: 'هل أنت متأكد من مغادرة الفريق؟', en: 'Are you sure you want to leave this team?' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'مغادرة', en: 'Leave' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void leaveTeam(team.id)
              .then(async () => {
                await refresh();
                router.back();
              })
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  const handleDisband = () => {
    if (!team) return;
    showDialog(
      tx({ ar: 'حل الفريق نهائياً', en: 'Disband team' }),
      tx({ ar: 'سيتم حذف الفريق وإلغاء كود الدعوة. هل تريد المتابعة؟', en: 'This will disband the team permanently. Continue?' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'حل الفريق', en: 'Disband' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void disbandTeam(team.id)
              .then(async () => {
                await refresh();
                router.back();
              })
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  return {
    isAr,
    userId,
    busy,
    query,
    team,
    isCaptain,
    isMember,
    verifiedMainCount,
    readyFor5v5,
    copyCode,
    handleRegenerate,
    handleRemove,
    handleTransfer,
    handleLeave,
    handleDisband,
  };
}

export type TeamDetailController = ReturnType<typeof useTeamDetail>;
