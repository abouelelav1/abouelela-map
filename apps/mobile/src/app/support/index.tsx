import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronRight, Headphones, MessageSquarePlus, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
    Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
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
  SUPPORT_CATEGORIES,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_LIMITS,
  SUPPORT_STATUS_LABELS,
  validateNewTicketInput,
  type SupportActionError,
  type SupportCategory,
  type SupportFormError,
  type SupportStatus,
} from '@/domain/support/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  createSupportTicket,
  fetchMySupportTickets,
  fetchSupportContextOptions,
  SupportActionFailure,
} from '@/services/support/supportService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const FORM_ERRORS: Record<SupportFormError, { ar: string; en: string }> = {
  bad_category: { ar: 'اختر تصنيف المشكلة.', en: 'Select a valid category.' },
  bad_subject: { ar: 'عنوان التذكرة لازم يكون بين 5 و 120 حرف.', en: 'Subject must be 5–120 characters.' },
  bad_body: { ar: 'اكتب تفاصيل مشكلتك (حتى 2000 حرف).', en: 'Enter ticket details (up to 2000 chars).' },
};

const ACTION_ERRORS: Record<SupportActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت للتواصل مع الدعم.', en: 'Internet connection is required.' },
  signed_out: { ar: 'سجّل دخول الأول عشان تفتح تذكرة.', en: 'Sign in first to open a ticket.' },
  open_limit_reached: { ar: 'لديك 5 تذاكر مفتوحة بالفعل. أغلق تذكرة قديمة أولاً.', en: 'Open ticket limit reached (5).' },
  ticket_closed: { ar: 'هذه التذكرة مغلقة.', en: 'This ticket is closed.' },
  payment_not_found: { ar: 'طلب الدفع المرتبط غير موجود.', en: 'Linked payment order not found.' },
  not_found: { ar: 'التذكرة غير موجودة.', en: 'Ticket not found.' },
  picture_failed: { ar: 'الصورة ماترفعتش.', en: 'The picture could not be uploaded.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مجدداً.', en: 'Something went wrong. Try again.' },
};

function statusColor(status: SupportStatus): { fg: string; bg: string } {
  switch (status) {
    case 'open':
      return { fg: colors.danger, bg: colors.dangerMuted };
    case 'in_progress':
      return { fg: colors.primaryHover, bg: colors.goldMuted };
    case 'awaiting_user':
      return { fg: colors.goldHighlight, bg: colors.goldMuted };
    case 'resolved':
      return { fg: colors.success, bg: colors.successMuted };
    default:
      return { fg: colors.textSecondary, bg: colors.chip };
  }
}

export default function SupportTicketsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState<SupportCategory>('verification');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [paymentOrderId, setPaymentOrderId] = useState<string | null>(null);
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ticketsQuery = useQuery({
    queryKey: ['support', 'tickets', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchMySupportTickets(userId),
  });

  const optionsQuery = useQuery({
    queryKey: ['support', 'context-options', userId, isAr],
    enabled: Boolean(userId) && modalOpen,
    queryFn: () => fetchSupportContextOptions(userId, isAr),
  });

  const tickets = ticketsQuery.data ?? [];
  const options = optionsQuery.data;

  const handleCreate = async () => {
    if (!userId) return;
    const checked = validateNewTicketInput({
      category,
      subject,
      body,
      relatedPaymentOrderId: paymentOrderId,
      relatedTournamentId: tournamentId,
    });
    if (!checked.ok) {
      showDialog(tx({ ar: 'راجع البيانات', en: 'Check details' }), tx(FORM_ERRORS[checked.error]));
      return;
    }

    setBusy(true);
    try {
      const id = await createSupportTicket(userId, checked.value);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModalOpen(false);
      setSubject('');
      setBody('');
      setPaymentOrderId(null);
      setTournamentId(null);
      await qc.invalidateQueries({ queryKey: ['support', 'tickets'] });
      router.push(`/support/${id}` as Href);
    } catch (e) {
      const code: SupportActionError = e instanceof SupportActionFailure ? e.code : 'unknown';
      showDialog(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ACTION_ERRORS[code]));
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={ticketsQuery.isRefetching}
              onRefresh={() => void ticketsQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'مركز الدعم الفني' : 'Support Center'}
            subtitle={isAr ? 'كلّم إدارة MOBA PRO في مشاكل الحساب والبطولات والدفع' : 'Direct help desk for account, verification, payment & tournament issues'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.iconBadge}>
                <Headphones size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'تذاكر الدعم المباشر' : 'Direct Support Tickets'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'افتح تذكرة، والرد هيوصلك هنا في التطبيق.'
                    : 'Open a ticket and track staff replies right inside the app.'}
                </Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول للتواصل مع الدعم' : 'Sign in to contact support'}
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : (
              <GradientButton
                label={isAr ? '+ افتح تذكرة جديدة' : '+ Open New Support Ticket'}
                variant="gold"
                onPress={() => setModalOpen(true)}
              />
            )}
          </GradientCard>

          {userId ? (
            ticketsQuery.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : ticketsQuery.isError && !ticketsQuery.data ? (
              <ErrorState onRetry={() => void ticketsQuery.refetch()} />
            ) : tickets.length === 0 ? (
              <GradientCard contentStyle={styles.centerBox}>
                <MessageSquarePlus size={30} color={colors.textSecondary} />
                <Text style={styles.emptyTitle}>{isAr ? 'مفيش تذاكر دلوقتي' : 'No support tickets yet'}</Text>
                <Text style={styles.muted}>
                  {isAr ? 'لو عندك مشكلة في التوثيق أو الدفع أو البطولات، افتح تذكرة وهنساعدك.' : 'Need help with verification, payments or matches? Open a ticket anytime.'}
                </Text>
              </GradientCard>
            ) : (
              tickets.map((ticket, idx) => {
                const badge = statusColor(ticket.status);
                return (
                  <Animated.View key={ticket.id} entering={FadeInDown.delay(idx * 40).duration(240)}>
                    <Pressable
                      onPress={() => router.push(`/support/${ticket.id}` as Href)}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <GradientCard contentStyle={styles.ticketCard}>
                        <View style={styles.ticketHead}>
                          <View style={styles.catPill}>
                            <Text style={styles.catText}>{tx(SUPPORT_CATEGORY_LABELS[ticket.category])}</Text>
                          </View>
                          <View style={[styles.statusPill, { backgroundColor: badge.bg, borderColor: badge.fg }]}>
                            <Text style={[styles.statusText, { color: badge.fg }]}>
                              {tx(SUPPORT_STATUS_LABELS[ticket.status])}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.titleRow}>
                          <Text style={styles.ticketTitle} numberOfLines={2}>{ticket.subject}</Text>
                          <ChevronRight size={18} color={colors.textSecondary} />
                        </View>
                        <Text style={styles.dateText}>
                          {new Date(ticket.updatedAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB')}
                        </Text>
                      </GradientCard>
                    </Pressable>
                  </Animated.View>
                );
              })
            )
          ) : null}
        </ScrollView>

        {/* New Ticket Modal */}
        <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <View style={styles.modalSheet}>
                <View style={styles.modalHead}>
                  <Text style={styles.modalTitle}>{isAr ? 'تذكرة دعم جديدة' : 'New Support Ticket'}</Text>
                  <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                    <X size={20} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.group}>
                  <Text style={styles.label}>{isAr ? 'القسم:' : 'Category:'}</Text>
                  <View style={styles.chipsWrap}>
                    {SUPPORT_CATEGORIES.map((c) => {
                      const active = category === c;
                      return (
                        <Pressable
                          key={c}
                          onPress={() => setCategory(c)}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {tx(SUPPORT_CATEGORY_LABELS[c])}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {category === 'payment' && options && options.paymentOrders.length > 0 ? (
                  <View style={styles.group}>
                    <Text style={styles.label}>{isAr ? 'ربط بطلب دفع (اختياري):' : 'Link payment order (optional):'}</Text>
                    <View style={styles.chipsWrap}>
                      {options.paymentOrders.map((o) => {
                        const active = paymentOrderId === o.id;
                        return (
                          <Pressable
                            key={o.id}
                            onPress={() => setPaymentOrderId(active ? null : o.id)}
                            style={[styles.chip, active && styles.chipActive]}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {category === 'tournament' && options && options.tournaments.length > 0 ? (
                  <View style={styles.group}>
                    <Text style={styles.label}>{isAr ? 'ربط ببطولة (اختياري):' : 'Link tournament (optional):'}</Text>
                    <View style={styles.chipsWrap}>
                      {options.tournaments.map((t) => {
                        const active = tournamentId === t.id;
                        return (
                          <Pressable
                            key={t.id}
                            onPress={() => setTournamentId(active ? null : t.id)}
                            style={[styles.chip, active && styles.chipActive]}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                <View style={styles.group}>
                  <Text style={styles.label}>{isAr ? 'عنوان المشكلة:' : 'Subject:'}</Text>
                  <TextInput
                    value={subject}
                    onChangeText={setSubject}
                    maxLength={SUPPORT_LIMITS.subjectMax}
                    placeholder={isAr ? 'مثال: سؤال عن صورة التوثيق' : 'e.g. Verification screenshot question'}
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>

                <View style={styles.group}>
                  <Text style={styles.label}>{isAr ? 'تفاصيل المشكلة:' : 'Details:'}</Text>
                  <TextInput
                    value={body}
                    onChangeText={setBody}
                    multiline
                    maxLength={SUPPORT_LIMITS.bodyMax}
                    placeholder={isAr ? 'اشرح المشكلة بالتفصيل عشان نحلها أسرع...' : 'Describe your issue clearly...'}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.textArea]}
                  />
                </View>

                <GradientButton
                  label={busy ? (isAr ? 'جاري الإرسال...' : 'Submitting...') : isAr ? 'إرسال التذكرة' : 'Submit Ticket'}
                  variant="gold"
                  disabled={busy}
                  onPress={() => void handleCreate()}
                />
              </View>
            </ScrollView>
          </View>
        </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBadge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  ticketCard: { padding: spacing.lg, gap: spacing.xs },
  ticketHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  catPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catText: { color: colors.textSecondary, fontSize: 11, fontWeight: fontWeight.bold },
  statusPill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1 },
  statusText: { fontSize: 11, fontWeight: fontWeight.black },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: 2 },
  ticketTitle: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  dateText: { color: colors.textMuted, fontSize: 11, textAlign: 'left' },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modalScroll: { flexGrow: 1, justifyContent: 'flex-end' },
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
  group: { gap: 6 },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.goldMuted, borderColor: colors.goldHighlight },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.goldHighlight },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
  },
  textArea: { minHeight: 96, textAlignVertical: 'top' },
});
