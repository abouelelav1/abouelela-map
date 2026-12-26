import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { CircleCheck, Timer } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { sharesOf, stageOf, type ChallengeError, type ChallengeStage, type LiveChallenge } from '@/domain/community/challenge';
import { useRefreshRewards } from '@/features/arcade/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { analytics } from '@/services/analytics';
import { answerChallenge, ChallengeFailure, fetchChallenge } from '@/services/community/challengeService';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';

type Pair = { ar: string; en: string };
const ERRORS: Record<ChallengeError, Pair> = {
  signed_out: { ar: 'سجّل دخول الأول.', en: 'Sign in first.' },
  suspended: { ar: 'حسابك موقوف، فمش هتقدر تجاوب.', en: 'Your account is suspended, so you cannot answer.' },
  closed: { ar: 'الوقت خلص.', en: 'Time is up.' },
  answered: { ar: 'انت جاوبت قبل كده.', en: 'You have already answered.' },
  offline: { ar: 'محتاج إنترنت عشان تجاوب.', en: 'Answering needs a connection.' },
  unknown: { ar: 'إجابتك ماوصلتش. جرّب تاني.', en: 'Your answer did not arrive. Try again.' },
};
const note = (stage: ChallengeStage, c: LiveChallenge): Pair => ({
  answer: { ar: `الإجابة الصح بـ ${c.coins} كوين. إجابة واحدة ومجانًا.`, en: `The right answer gives ${c.coins} Coins. One answer, free.` },
  waiting: { ar: 'إجابتك اتسجلت. استنى النتيجة.', en: 'Your answer is in. Wait for the result.' },
  closed: { ar: 'الوقت خلص. استنى النتيجة.', en: 'Time is up. Wait for the result.' },
  won: { ar: `صح! كسبت ${c.coins} كوين.`, en: `Right! You won ${c.coins} Coins.` },
  lost: { ar: 'المرة دي لأ. استنى التحدي الجاي.', en: 'Not this time. Wait for the next one.' },
  ended: { ar: `خلص، وكسب فيه ${c.winners ?? 0} لاعب.`, en: `It ended with ${c.winners ?? 0} winners.` },
  cancelled: { ar: 'التحدي اتلغى.', en: 'This challenge was cancelled.' },
})[stage];

/** The question of the live, while there is one. Nothing at all otherwise. */
export function LiveChallengeCard() {
  const { userId } = useAuthSession();
  const focused = useIsFocused();
  const query = useQuery({ queryKey: ['community', 'challenge', userId], queryFn: fetchChallenge, enabled: isSupabaseConfigured() && focused, refetchInterval: 12_000, staleTime: 5_000, retry: false });
  return query.data ? <Card key={query.data.id} c={query.data} /> : null;
}

function Card({ c }: { c: LiveChallenge }) {
  const isAr = useLocale().locale === 'ar';
  const tx = (p: Pair) => (isAr ? p.ar : p.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const refresh = useRefreshRewards();
  const [tick, setTick] = useState(c.secondsLeft);
  // The server's own number wins when it is lower than the clock on the screen.
  const left = Math.min(tick, c.secondsLeft);
  const running = c.status === 'open' && c.secondsLeft > 0;
  useEffect(() => {
    if (!running) return undefined;
    const end = Date.now() + c.secondsLeft * 1000;
    const timer = setInterval(() => setTick(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [running, c.secondsLeft]);
  const stage = stageOf(c, left);
  const won = stage === 'won';
  useEffect(() => {
    if (won) refresh();
  }, [won, refresh]);
  const send = useMutation({
    mutationFn: (choice: number) => answerChallenge(c.id, choice),
    onSuccess: () => analytics.track({ name: 'live_challenge_answered', challenge: c.id }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['community', 'challenge'] }),
  });
  const press = (choice: number) => {
    if (!userId) return router.push('/auth/login');
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    send.mutate(choice);
  };
  const mine = c.myChoice ?? (send.isPending || send.isSuccess ? (send.variables ?? null) : null);
  const shares = sharesOf(c.counts);
  const error = send.error ? tx(ERRORS[send.error instanceof ChallengeFailure ? send.error.code : 'unknown']) : null;
  return (
    <ChamferBox corners={tactical.goldEdge} style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.tag}>{isAr ? 'تحدي اللايف' : 'Live challenge'}</Text>
        {c.status === 'open' && left > 0 ? (
          <View style={styles.time}>
            <View><Timer size={15} color={colors.textSecondary} /></View>
            <Text numeric style={styles.timeText}>{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.question} accessibilityRole="header">{c.question}</Text>
      {c.options.map((option, i) => {
        const n = i + 1;
        const right = c.correct === n;
        const picked = mine === n;
        return (
          <Pressable
            key={option}
            disabled={stage !== 'answer' || send.isPending || mine !== null}
            onPress={() => press(n)}
            accessibilityRole="button"
            accessibilityState={{ selected: picked, disabled: stage !== 'answer' || mine !== null }}
            style={({ pressed }) => [styles.option, picked && styles.picked, right && styles.right, pressed && styles.pressed]}
          >
            <Text style={styles.optionText}>{option}</Text>
            {shares ? <Text numeric style={styles.share}>{`${shares[i]}%`}</Text> : null}
            {right ? <View><CircleCheck size={18} color={colors.success} /></View> : null}
          </Pressable>
        );
      })}
      <Text style={[styles.note, won && styles.won]}>{tx(note(stage, c))}</Text>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tag: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  time: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timeText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  question: { color: colors.text, fontSize: fontSize.md, lineHeight: 25, fontWeight: fontWeight.bold, textAlign: 'left' },
  option: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: tactical.steelLight, borderRadius: radius.sm, backgroundColor: colors.background },
  picked: { borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  right: { borderColor: colors.success },
  pressed: { opacity: 0.8 },
  optionText: { flex: 1, color: colors.text, fontSize: fontSize.md, textAlign: 'left' },
  share: { color: colors.textSecondary, fontSize: fontSize.sm },
  note: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  won: { color: colors.success, fontWeight: fontWeight.bold },
  error: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left' },
});
