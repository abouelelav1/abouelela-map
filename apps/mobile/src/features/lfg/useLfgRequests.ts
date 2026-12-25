import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { Platform } from 'react-native';

import { waitingCount, type LfgRequestError } from '@/domain/lfg/requests';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { showDialog } from '@/lib/dialog';
import { answerLfgRequest, fetchMyLfgRequests, LfgRequestFailure, renewLfgPost, sendLfgRequest, withdrawLfgRequest } from '@/services/lfg/requestsService';

const ERRORS: Record<LfgRequestError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت.', en: 'Internet connection required.' },
  signed_out: { ar: 'سجّل دخولك الأول.', en: 'Please sign in first.' },
  suspended: { ar: 'حسابك موقوف دلوقتي. كلّم الدعم.', en: 'Your account is suspended. Contact Support.' },
  posting_muted: { ar: 'النشر والطلبات متوقفين على حسابك مؤقتًا. التفاصيل في الإشعارات.', en: 'Posting and requests are paused on your account. See your notifications.' },
  posting_limit: { ar: 'وصلت لحد الطلبات النهارده. جرّب بكرة.', en: 'You reached today’s limit of requests. Try again tomorrow.' },
  verification_required: { ar: 'لازم الحساب يكون موثّق عشان ينضم لتيم.', en: 'The account must be verified to join a team.' },
  post_ended: { ar: 'الإعلان ده خلص أو اتقفل. لو هو إعلانك، جدّده وبعدين اقبل.', en: 'This post has ended or closed. If it is yours, renew it and then accept.' },
  already_sent: { ar: 'انت بعت طلب على الإعلان ده قبل كده.', en: 'You already answered this post.' },
  already_member: { ar: 'اللاعب في التيم ده بالفعل.', en: 'Already in this team.' },
  team_full: { ar: 'التيم اكتمل ومفيهوش مكان.', en: 'The team is full.' },
  not_enough_matches: { ar: 'عدد مبارياتك الموثّق أقل من المطلوب في الإعلان ده.', en: 'Your verified matches are below what this post asks for.' },
  captain_only: { ar: 'الكابتن الحالي للتيم بس هو اللي يقدر يعمل كده.', en: 'Only the team’s current captain can do this.' },
  answered: { ar: 'الطلب ده اترد عليه أو اتسحب.', en: 'This request was already answered or withdrawn.' },
  post_limit_reached: { ar: 'عندك 3 إعلانات شغالة. اقفل واحد الأول.', en: 'You have 3 live posts. Close one first.' },
  unknown: { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Something went wrong. Please try again.' },
};

/** My requests in both directions, and everything that can be done with them. */
export function useLfgRequests() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['lfg', 'requests', userId],
    enabled: Boolean(userId),
    queryFn: fetchMyLfgRequests,
    refetchInterval: 45_000,
  });
  const items = useMemo(() => query.data ?? [], [query.data]);

  const onError = (e: unknown) => {
    const code: LfgRequestError = e instanceof LfgRequestFailure ? e.code : 'unknown';
    showDialog(isAr ? 'تنبيه' : 'Notice', isAr ? ERRORS[code].ar : ERRORS[code].en);
  };
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['lfg'] }), qc.invalidateQueries({ queryKey: ['teams'] })]);
  const done = () => {
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const send = useMutation({
    mutationFn: (v: { postId: string; teamId: string | null; message: string }) => sendLfgRequest(v.postId, v.teamId, v.message),
    onSuccess: done,
    onError,
    onSettled: refresh,
  });
  const answer = useMutation({ mutationFn: (v: { id: string; accept: boolean }) => answerLfgRequest(v.id, v.accept), onSuccess: done, onError, onSettled: refresh });
  const withdraw = useMutation({ mutationFn: withdrawLfgRequest, onError, onSettled: refresh });
  const renew = useMutation({ mutationFn: renewLfgPost, onSuccess: done, onError, onSettled: refresh });

  return { isAr, userId, query, items, waiting: waitingCount(items), send, answer, withdraw, renew, busy: send.isPending || answer.isPending || withdraw.isPending || renew.isPending };
}

export type LfgRequestsController = ReturnType<typeof useLfgRequests>;
