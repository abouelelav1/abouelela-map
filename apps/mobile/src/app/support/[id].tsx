import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Lock, Send, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
    KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showDialog } from '@/lib/dialog';
import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_LIMITS,
  SUPPORT_STATUS_LABELS,
  validateTicketReply,
  type SupportActionError,
} from '@/domain/support/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  closeMySupportTicket,
  fetchSupportTicketThread,
  sendSupportReply,
  SupportActionFailure,
} from '@/services/support/supportService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const ERRORS: Record<SupportActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت.', en: 'Internet connection required.' },
  signed_out: { ar: 'سجل الدخول أولاً.', en: 'Please sign in first.' },
  open_limit_reached: { ar: 'وصلت للحد الأقصى للتذاكر المفتوحة.', en: 'Open ticket limit reached.' },
  ticket_closed: { ar: 'التذكرة مغلقة ولا يمكن الرد عليها.', en: 'Ticket is closed.' },
  payment_not_found: { ar: 'طلب الدفع غير موجود.', en: 'Payment order not found.' },
  not_found: { ar: 'التذكرة غير موجودة.', en: 'Ticket not found.' },
  picture_failed: { ar: 'الصورة ماترفعتش.', en: 'The picture could not be uploaded.' },
  unknown: { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Unexpected error.' },
};

export default function SupportTicketThreadScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const ticketId = typeof id === 'string' ? id : '';
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['support', 'thread', ticketId],
    enabled: Boolean(ticketId),
    queryFn: () => fetchSupportTicketThread(ticketId),
  });

  const thread = query.data;
  const ticket = thread?.ticket;
  const isClosed = ticket?.status === 'closed';

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['support', 'thread', ticketId] }),
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] }),
    ]);
  };

  const showError = (e: unknown) => {
    const code: SupportActionError = e instanceof SupportActionFailure ? e.code : 'unknown';
    showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
  };

  const handleSend = async () => {
    if (!userId || !ticket) return;
    const checked = validateTicketReply(reply);
    if (!checked.ok) {
      showDialog(tx({ ar: 'اكتب رسالتك', en: 'Message required' }), tx({ ar: 'الرد لا يمكن أن يكون فارغاً.', en: 'Reply cannot be empty.' }));
      return;
    }
    setBusy(true);
    try {
      await sendSupportReply(userId, ticket.id, checked.body);
      if (Platform.OS !== 'web') void Haptics.selectionAsync();
      setReply('');
      await refresh();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    if (!ticket) return;
    showDialog(
      tx({ ar: 'إغلاق التذكرة', en: 'Close ticket' }),
      tx({ ar: 'هل تم حل مشكلتك وتريد إغلاق هذه التذكرة نهائياً؟', en: 'Mark this ticket as closed?' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'إغلاق التذكرة', en: 'Close Ticket' }),
          onPress: () => {
            setBusy(true);
            void closeMySupportTicket(ticket.id)
              .then(refresh)
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.root}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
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
              title={ticket ? ticket.subject : isAr ? 'محادثة الدعم' : 'Support Ticket'}
              subtitle={
                ticket
                  ? `${tx(SUPPORT_CATEGORY_LABELS[ticket.category])} • ${tx(SUPPORT_STATUS_LABELS[ticket.status])}`
                  : undefined
              }
              accessory={
                ticket && !isClosed ? (
                  <Pressable onPress={handleClose} disabled={busy} style={styles.closeBtn}>
                    <CheckCircle2 size={14} color={colors.success} />
                    <Text style={styles.closeBtnText}>{isAr ? 'إغلاق' : 'Close'}</Text>
                  </Pressable>
                ) : undefined
              }
            />

            {query.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : query.isError && !thread ? (
              <ErrorState onRetry={() => void query.refetch()} />
            ) : !thread || !ticket ? (
              <GradientCard contentStyle={styles.centerBox}>
                <Text style={styles.muted}>{isAr ? 'التذكرة غير موجودة.' : 'Ticket not found.'}</Text>
              </GradientCard>
            ) : (
              <View style={styles.threadWrap}>
                {thread.messages.map((m) => (
                  <View
                    key={m.id}
                    style={[styles.bubble, m.isStaff ? styles.staffBubble : styles.userBubble]}
                  >
                    <View style={styles.bubbleHead}>
                      <View style={styles.authorRow}>
                        {m.isStaff ? <ShieldCheck size={14} color={colors.goldHighlight} /> : null}
                        <Text style={[styles.authorName, m.isStaff && styles.staffName]}>
                          {m.isStaff
                            ? isAr ? 'فريق دعم MOBA PRO' : 'MOBA PRO Support'
                            : isAr ? 'أنت' : 'You'}
                        </Text>
                      </View>
                      <Text style={styles.msgTime}>
                        {new Date(m.createdAt).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    <Text style={styles.msgBody}>{m.body}</Text>
                    {m.hasPicture ? <Text style={styles.withPicture}>{isAr ? 'معاها صورة' : 'With a picture'}</Text> : null}
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {ticket ? (
            isClosed ? (
              <View style={styles.closedBar}>
                <Lock size={15} color={colors.textSecondary} />
                <Text style={styles.muted}>{isAr ? 'هذه التذكرة مغلقة.' : 'This ticket is closed.'}</Text>
              </View>
            ) : (
              <View style={styles.composer}>
                <TextInput
                  value={reply}
                  onChangeText={setReply}
                  maxLength={SUPPORT_LIMITS.bodyMax}
                  multiline
                  placeholder={isAr ? 'اكتب ردك هنا...' : 'Write your reply...'}
                  placeholderTextColor={colors.textMuted}
                  style={styles.replyInput}
                />
                <Pressable
                  onPress={() => void handleSend()}
                  disabled={busy || !reply.trim()}
                  style={[styles.sendBtn, (!reply.trim() || busy) && styles.sendDisabled]}
                >
                  <Send size={18} color={colors.background} />
                </Pressable>
              </View>
            )
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.successMuted,
    borderWidth: 1,
    borderColor: colors.success,
  },
  closeBtnText: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  threadWrap: { gap: spacing.sm },
  bubble: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 6,
  },
  userBubble: {
    backgroundColor: colors.goldMuted,
    borderColor: colors.glowBorder,
  },
  staffBubble: {
    backgroundColor: colors.surface,
    borderColor: 'rgba(245,158,11,0.55)',
  },
  bubbleHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  authorName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  staffName: { color: colors.goldHighlight },
  msgTime: { color: colors.textMuted, fontSize: 10 },
  withPicture: { color: colors.goldHighlight, fontSize: fontSize.xs, textAlign: 'left', marginTop: 4 },
  msgBody: { color: colors.text, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  closedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  replyInput: {
    flex: 1,
    maxHeight: 110,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.sm,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.goldHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.45 },
});
