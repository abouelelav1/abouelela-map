import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronRight, Crown, Plus, Shield, ShieldAlert, UserPlus, Users, X } from 'lucide-react-native';
import { useState } from 'react';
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
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  normalizeInviteCode,
  validateCreateTeamInput,
  type TeamActionError,
  type TeamFormError,
} from '@/domain/teams/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  createTeam,
  fetchMyTeams,
  joinTeamByCode,
  TeamActionFailure,
} from '@/services/teams/teamsService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const FORM_ERRORS: Record<TeamFormError, { ar: string; en: string }> = {
  bad_name: { ar: 'اسم الفريق لازم يكون بين 3 و 32 حرف.', en: 'Team name must be 3–32 characters.' },
  bad_tag: { ar: 'تاج الفريق من 2 إلى 5 حروف إنجليزية أو أرقام (مثال: EGY).', en: 'Tag must be 2–5 uppercase letters/numbers (e.g. EGY).' },
  bad_description: { ar: 'الوصف طويل جداً (الحد الأقصى 280 حرف).', en: 'Description max length is 280 characters.' },
  bad_invite_code: { ar: 'كود الدعوة لازم يكون 10 حروف وأرقام.', en: 'Invite code must be 10 alphanumeric characters.' },
};

const ACTION_ERRORS: Record<TeamActionError, { ar: string; en: string }> = {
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

export default function TeamsListScreen() {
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
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ACTION_ERRORS[code]));
  };

  const handleCreate = async () => {
    const check = validateCreateTeamInput({ name, tag, description });
    if (!check.ok) {
      Alert.alert(tx({ ar: 'راجع البيانات', en: 'Check details' }), tx(FORM_ERRORS[check.error]));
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
      Alert.alert(tx({ ar: 'كود غير صالح', en: 'Invalid code' }), tx(FORM_ERRORS[check.error]));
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

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={teamsQuery.isRefetching}
              onRefresh={() => void teamsQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'الفرق التنافسية (5v5)' : 'Competitive Teams (5v5)'}
            subtitle={isAr ? 'كوّن فريقك وشارك في بطولات MOBA PRO الرسمية' : 'Build your squad & enter official 5v5 brackets'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.iconBadge}>
                <Shield size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'إدارة تشكيلتك 5v5' : 'Manage Your 5v5 Squad'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'بطولات 5v5 تتطلب 5 لاعبين أساسيين بحسابات موثّقة موسمياً (90 يوم).'
                    : '5v5 tournaments require 5 main players with active seasonal verification.'}
                </Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول لإدارة فرقك' : 'Sign in to manage teams'}
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : !isVerified ? (
              <View style={styles.gateBox}>
                <View style={styles.rowGap}>
                  <ShieldAlert size={16} color={colors.goldHighlight} />
                  <Text style={styles.gateText}>
                    {isAr ? 'وثّق حسابك الموسمي أولاً لتتمكن من إنشاء فريق أو الانضمام.' : 'Verify your account seasonally first to create or join a team.'}
                  </Text>
                </View>
                <GradientButton
                  label={isAr ? 'توثيق الحساب الآن' : 'Verify Account Now'}
                  variant="gold"
                  onPress={() => router.push('/account/verify' as Href)}
                />
              </View>
            ) : (
              <View style={styles.actionRow}>
                <Pressable onPress={() => setModal('create')} style={[styles.actionBtn, styles.primaryBtn]}>
                  <Plus size={16} color={colors.background} />
                  <Text style={styles.primaryBtnText}>{isAr ? 'إنشاء فريق' : 'Create Team'}</Text>
                </Pressable>
                <Pressable onPress={() => setModal('join')} style={[styles.actionBtn, styles.secondaryBtn]}>
                  <UserPlus size={16} color={colors.text} />
                  <Text style={styles.secondaryBtnText}>{isAr ? 'انضمام بكود' : 'Join by Code'}</Text>
                </Pressable>
              </View>
            )}
          </GradientCard>

          {userId ? (
            teamsQuery.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : teams.length === 0 ? (
              <GradientCard contentStyle={styles.centerBox}>
                <Users size={32} color={colors.textSecondary} />
                <Text style={styles.emptyTitle}>{isAr ? 'لست منضماً لأي فريق بعد' : 'No teams yet'}</Text>
                <Text style={styles.muted}>
                  {isAr
                    ? 'أنشئ فريقك الخاص وشارك كود الدعوة مع أصدقائك، أو انضم لفريق موجود.'
                    : 'Create your own squad and share the invite code, or join an existing team.'}
                </Text>
              </GradientCard>
            ) : (
              teams.map((team, idx) => (
                <Animated.View key={team.id} entering={FadeInDown.delay(idx * 45).duration(240)}>
                  <Pressable
                    onPress={() => router.push(`/teams/${team.id}` as Href)}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <GradientCard contentStyle={styles.teamCard}>
                      <View style={styles.teamTop}>
                        <View style={styles.tagBox}>
                          <Text style={styles.tagText}>{team.tag}</Text>
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.teamName}>{team.name}</Text>
                          <View style={styles.metaRow}>
                            <Users size={13} color={colors.primaryHover} />
                            <Text numeric style={styles.metaText}>
                              {team.memberCount} / {team.maxMembers}
                            </Text>
                            {team.myRole === 'captain' ? (
                              <View style={styles.captainPill}>
                                <Crown size={11} color={colors.goldHighlight} />
                                <Text style={styles.captainText}>{isAr ? 'كابتن' : 'Captain'}</Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                        <ChevronRight size={18} color={colors.textSecondary} />
                      </View>
                      {team.description ? (
                        <Text style={styles.descText} numberOfLines={2}>{team.description}</Text>
                      ) : null}
                    </GradientCard>
                  </Pressable>
                </Animated.View>
              ))
            )
          ) : null}
        </ScrollView>

        {/* Create / Join Modal */}
        <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={() => setModal(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>
                  {modal === 'create'
                    ? isAr ? 'إنشاء فريق تنافسي جديد' : 'Create Competitive Team'
                    : isAr ? 'الانضمام لفريق بكود الدعوة' : 'Join Team via Invite Code'}
                </Text>
                <Pressable onPress={() => setModal(null)} hitSlop={8}>
                  <X size={20} color={colors.textSecondary} />
                </Pressable>
              </View>

              {modal === 'create' ? (
                <>
                  <View>
                    <Text style={styles.label}>{isAr ? 'اسم الفريق' : 'Team Name'}</Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder={isAr ? 'مثال: Cairo Mythics' : 'e.g. Cairo Mythics'}
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View>
                    <Text style={styles.label}>{isAr ? 'تاج الفريق (2–5 حروف إنجليزية/أرقام)' : 'Team Tag (2–5 chars)'}</Text>
                    <TextInput
                      value={tag}
                      onChangeText={(v) => setTag(v.toUpperCase())}
                      maxLength={5}
                      autoCapitalize="characters"
                      placeholder="EGY"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View>
                    <Text style={styles.label}>{isAr ? 'وصف قصير (اختياري)' : 'Description (optional)'}</Text>
                    <TextInput
                      value={description}
                      onChangeText={setDescription}
                      placeholder={isAr ? 'فريق بطولات موبا برو...' : 'Competitive MLBB squad...'}
                      placeholderTextColor={colors.textMuted}
                      multiline
                      style={[styles.input, styles.textArea]}
                    />
                  </View>
                  <GradientButton
                    label={busy ? (isAr ? 'جاري الإنشاء...' : 'Creating...') : isAr ? 'إنشاء الفريق الآن' : 'Create Team'}
                    variant="gold"
                    disabled={busy}
                    onPress={() => void handleCreate()}
                  />
                </>
              ) : (
                <>
                  <View>
                    <Text style={styles.label}>{isAr ? 'كود الدعوة (10 خانات)' : '10-Character Invite Code'}</Text>
                    <TextInput
                      value={inviteCode}
                      onChangeText={(v) => setInviteCode(v.toUpperCase())}
                      autoCapitalize="characters"
                      placeholder="A1B2C3D4E5"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <GradientButton
                    label={busy ? (isAr ? 'جاري الانضمام...' : 'Joining...') : isAr ? 'انضمام للفريق' : 'Join Squad'}
                    variant="gold"
                    disabled={busy}
                    onPress={() => void handleJoin()}
                  />
                </>
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBadge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  gateBox: { gap: spacing.sm },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gateText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  primaryBtn: { backgroundColor: colors.goldHighlight },
  primaryBtnText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  secondaryBtn: { backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.glowBorder },
  secondaryBtnText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  teamCard: { padding: spacing.lg, gap: spacing.sm },
  teamTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tagBox: {
    minWidth: 52,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  teamName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  metaText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  captainPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
  },
  captainText: { color: colors.goldHighlight, fontSize: 10, fontWeight: fontWeight.black },
  descText: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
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
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, marginBottom: 4, textAlign: 'left' },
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
  textArea: { minHeight: 72, textAlignVertical: 'top' },
});
