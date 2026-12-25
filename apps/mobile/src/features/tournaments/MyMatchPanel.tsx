import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { showDialog } from '@/lib/dialog';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  canRequestReschedule,
  checkInPhase,
  rescheduleOptions,
  type MatchOpsError,
} from '@/domain/tournaments/matchOps';
import {
  cancelReschedule,
  checkInMatch,
  fetchMyMatchState,
  MatchOpsFailure,
  requestReschedule,
  respondReschedule,
  withdrawFromRunningTournament,
} from '@/services/tournaments/matchOpsService';
import { analytics, type MatchAction } from '@/services/analytics';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

type Tx = (m: { ar: string; en: string }) => string;

const ERRORS: Record<MatchOpsError, { ar: string; en: string }> = {
  offline: { ar: 'مفيش اتصال. جرّب تاني.', en: 'You are offline. Try again.' },
  checkin_closed: { ar: 'الـ Check-in مش مفتوح دلوقتي.', en: 'Check-in is not open right now.' },
  bad_time: { ar: 'اختار معاد بعد ساعة على الأقل وفي خلال 7 أيام.', en: 'Pick a time at least 1 hour and at most 7 days ahead.' },
  already_pending: { ar: 'فيه طلب تغيير معاد مستني الرد.', en: 'A reschedule request is already pending.' },
  not_reschedulable: { ar: 'الماتش ده مينفعش يتغير معاده دلوقتي.', en: 'This match cannot be rescheduled now.' },
  not_pending: { ar: 'الطلب ده اتقفل خلاص.', en: 'This request is no longer pending.' },
  not_running: { ar: 'مينفعش تنسحب دلوقتي.', en: 'You cannot withdraw right now.' },
  not_allowed: { ar: 'مش مسموحلك تعمل الخطوة دي.', en: 'You are not allowed to do that.' },
  unknown: { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Something went wrong. Try again.' },
};

const OPTION_LABELS: Record<string, { ar: string; en: string }> = {
  in_2h: { ar: 'بعد ساعتين', en: 'In 2 hours' },
  tonight: { ar: 'النهارده 9 بالليل', en: 'Tonight 9 PM' },
  tomorrow: { ar: 'بكرة 9 بالليل', en: 'Tomorrow 9 PM' },
  in_2_days: { ar: 'بعد بكرة 9 بالليل', en: 'In 2 days 9 PM' },
};

/**
 * "My match" panel for a registered captain: check-in, reschedule proposals, the referee flag,
 * and withdrawing from a running tournament. Plain styling with existing components.
 */
export function MyMatchPanel({ tournamentId, userId, isAr, tx, opponentName }: {
  tournamentId: string;
  userId: string | null;
  isAr: boolean;
  tx: Tx;
  opponentName: (registrationId: string | null) => string | null;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);

  const query = useQuery({
    queryKey: ['tournaments', 'my-match', tournamentId, userId],
    enabled: Boolean(tournamentId && userId),
    queryFn: () => fetchMyMatchState(tournamentId),
    refetchInterval: 60_000,
  });

  if (!userId) return null;
  if (query.isLoading) {
    return (
      <GradientCard contentStyle={styles.block}>
        <ActivityIndicator color={colors.goldHighlight} />
      </GradientCard>
    );
  }
  if (query.isError) {
    return (
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.muted}>{tx(ERRORS.unknown)}</Text>
        <Pressable onPress={() => void query.refetch()} accessibilityRole="button">
          <Text style={styles.link}>{tx({ ar: 'إعادة المحاولة', en: 'Retry' })}</Text>
        </Pressable>
      </GradientCard>
    );
  }
  const state = query.data;
  if (!state || state.tournamentStatus !== 'in_progress') return null;

  const run = async (fn: () => Promise<unknown>, action: MatchAction, success?: { ar: string; en: string }) => {
    setBusy(true);
    try {
      await fn();
      analytics.track({ name: 'match_action', action });
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (success) showDialog(tx(success));
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['tournaments', 'my-match', tournamentId] }),
        qc.invalidateQueries({ queryKey: ['tournaments', 'detail', tournamentId] }),
      ]);
    } catch (e) {
      const code: MatchOpsError = e instanceof MatchOpsFailure ? e.code : 'unknown';
      showDialog(tx({ ar: 'تعذّر التنفيذ', en: 'Could not complete' }), tx(ERRORS[code]));
    } finally {
      setBusy(false);
      setPicking(false);
    }
  };

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  const confirmWithdraw = () =>
    showDialog(
      tx({ ar: 'الانسحاب من البطولة؟', en: 'Withdraw from the tournament?' }),
      tx({ ar: 'الماتش الحالي هيتحسب للخصم، ومش هتقدر ترجع.', en: 'Your current match is forfeited to your opponent and you cannot rejoin.' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'انسحب', en: 'Withdraw' }),
          style: 'destructive',
          onPress: () => void run(() => withdrawFromRunningTournament(tournamentId), 'withdraw_running',
            { ar: 'تم الانسحاب.', en: 'You have withdrawn.' }),
        },
      ],
    );

  if (state.registrationStatus === 'withdrawn') {
    return (
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.title}>{tx({ ar: 'ماتشي', en: 'My match' })}</Text>
        <Text style={styles.muted}>{tx({ ar: 'انت انسحبت من البطولة دي.', en: 'You withdrew from this tournament.' })}</Text>
      </GradientCard>
    );
  }

  const m = state.match;
  const phase = m ? checkInPhase(m) : null;
  const opp = m ? opponentName(m.opponentRegistrationId) : null;

  return (
    <GradientCard variant="highlight" contentStyle={styles.block}>
      <Text style={styles.title}>{tx({ ar: 'ماتشي', en: 'My match' })}</Text>
      {!m ? (
        <Text style={styles.muted}>{tx({ ar: 'مفيش ماتش مستنيك دلوقتي. استنى نتيجة الدور اللي قبلك.', en: 'No match waiting for you right now.' })}</Text>
      ) : (
        <>
          <View style={styles.row}>
            <Text style={styles.label}>{tx({ ar: 'الخصم', en: 'Opponent' })}</Text>
            <Text style={styles.value}>{opp ?? tx({ ar: 'لسه بيتحدد', en: 'To be decided' })}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{tx({ ar: 'المعاد', en: 'Time' })}</Text>
            <Text style={styles.value}>{fmt(m.scheduledAt)}</Text>
          </View>

          {m.needsReferee ? (
            <Text style={styles.warn}>{tx({ ar: 'محدش عمل Check-in في الوقت. الحَكَم هيقرر نتيجة الماتش.', en: 'Neither side checked in on time. A referee will decide.' })}</Text>
          ) : null}

          {phase === 'open' ? (
            <GradientButton label={tx({ ar: 'Check-in دلوقتي', en: 'Check in now' })} variant="gold" disabled={busy}
              onPress={() => void run(() => checkInMatch(m.id), 'check_in', { ar: 'تمام، اتسجّل حضورك.', en: 'You are checked in.' })} />
          ) : null}
          {phase === 'not_open' ? (
            <Text style={styles.muted}>{tx({ ar: `الـ Check-in بيفتح ${fmt(m.checkinOpensAt)}`, en: `Check-in opens ${fmt(m.checkinOpensAt)}` })}</Text>
          ) : null}
          {phase === 'checked_in' ? (
            <Text style={styles.ok}>
              {tx({ ar: 'اتسجّل حضورك ✓', en: 'Checked in ✓' })}
              {' · '}
              {m.checkedInOpponent ? tx({ ar: 'الخصم جاهز', en: 'Opponent ready' }) : tx({ ar: 'مستنيين الخصم', en: 'Waiting for opponent' })}
            </Text>
          ) : null}
          {phase === 'open' || phase === 'checked_in' ? (
            <Text style={styles.muted}>{tx({ ar: `اللي مش هيعمل Check-in لحد ${fmt(m.checkinClosesAt)} هيخسر الماتش.`, en: `No check-in by ${fmt(m.checkinClosesAt)} forfeits the match.` })}</Text>
          ) : null}

          {m.reschedule ? (
            <View style={styles.request}>
              <Text style={styles.value}>
                {m.reschedule.mine
                  ? tx({ ar: 'طلبت تغيير المعاد لـ', en: 'You proposed' })
                  : tx({ ar: 'الخصم طالب تغيير المعاد لـ', en: 'Opponent proposed' })}{' '}
                {fmt(m.reschedule.proposedAt)}
              </Text>
              {m.reschedule.note ? <Text style={styles.muted}>{m.reschedule.note}</Text> : null}
              {m.reschedule.mine ? (
                <Pressable disabled={busy} onPress={() => void run(() => cancelReschedule(m.reschedule!.id), 'reschedule_cancel')} accessibilityRole="button">
                  <Text style={styles.link}>{tx({ ar: 'إلغاء الطلب', en: 'Cancel request' })}</Text>
                </Pressable>
              ) : (
                <View style={styles.actions}>
                  <GradientButton label={tx({ ar: 'موافق', en: 'Accept' })} disabled={busy} style={styles.flex}
                    onPress={() => void run(() => respondReschedule(m.reschedule!.id, true), 'reschedule_accept', { ar: 'اتغيّر المعاد.', en: 'Match time updated.' })} />
                  <GradientButton label={tx({ ar: 'رفض', en: 'Decline' })} variant="ghost" disabled={busy} style={styles.flex}
                    onPress={() => void run(() => respondReschedule(m.reschedule!.id, false), 'reschedule_decline')} />
                </View>
              )}
            </View>
          ) : canRequestReschedule(m) ? (
            picking ? (
              <View style={styles.request}>
                <Text style={styles.label}>{tx({ ar: 'اختار معاد جديد', en: 'Pick a new time' })}</Text>
                <View style={styles.chips}>
                  {rescheduleOptions().map((o) => (
                    <Pressable key={o.key} disabled={busy} style={styles.chip} accessibilityRole="button"
                      onPress={() => void run(() => requestReschedule(m.id, o.at), 'reschedule_request', { ar: 'اتبعت الطلب للخصم.', en: 'Request sent to your opponent.' })}>
                      <Text style={styles.chipText}>{tx(OPTION_LABELS[o.key] ?? { ar: o.key, en: o.key })}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable onPress={() => setPicking(false)} accessibilityRole="button">
                  <Text style={styles.link}>{tx({ ar: 'إلغاء', en: 'Cancel' })}</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={() => setPicking(true)} accessibilityRole="button">
                <Text style={styles.link}>{tx({ ar: 'اطلب تغيير المعاد', en: 'Request a new time' })}</Text>
              </Pressable>
            )
          ) : null}
        </>
      )}

      {state.canWithdraw ? (
        <Pressable disabled={busy} onPress={confirmWithdraw} accessibilityRole="button" style={styles.withdraw}>
          <Text style={styles.danger}>{tx({ ar: 'انسحاب من البطولة', en: 'Withdraw from tournament' })}</Text>
        </Pressable>
      ) : null}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.sm },
  value: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, flexShrink: 1 },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm },
  ok: { color: colors.success, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  warn: { color: colors.warning, fontSize: fontSize.sm },
  danger: { color: colors.danger, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  link: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  request: { gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.glowBorder, backgroundColor: colors.chip },
  chipText: { color: colors.text, fontSize: fontSize.sm },
  withdraw: { paddingTop: spacing.xs },
});
