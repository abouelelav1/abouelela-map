import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import {
  BadgeCheck,
  Copy,
  Crown,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { countVerifiedMainPlayers, type TeamActionError } from '@/domain/teams/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  disbandTeam,
  fetchTeamDetail,
  leaveTeam,
  regenerateTeamInvite,
  removeTeamMember,
  TeamActionFailure,
  transferTeamCaptain,
} from '@/services/teams/teamsService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const ERRORS: Record<TeamActionError, { ar: string; en: string }> = {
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

export default function TeamDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const teamId = typeof id === 'string' ? id : '';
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
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
  };

  const copyCode = async () => {
    if (!team?.inviteCode) return;
    await Clipboard.setStringAsync(team.inviteCode);
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    Alert.alert(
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
    Alert.alert(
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
    Alert.alert(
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
    Alert.alert(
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
    Alert.alert(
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

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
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
            title={team ? `[${team.tag}] ${team.name}` : isAr ? 'تفاصيل الفريق' : 'Team'}
            subtitle={team ? `${team.members.length} / ${team.maxMembers} ${isAr ? 'أعضاء' : 'Members'}` : undefined}
          />

          {query.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : !team ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.muted}>{isAr ? 'الفريق غير موجود أو تم حله.' : 'Team not found.'}</Text>
            </GradientCard>
          ) : (
            <>
              {/* 5v5 Readiness Card */}
              <GradientCard variant="highlight" contentStyle={styles.block}>
                {team.description ? <Text style={styles.desc}>{team.description}</Text> : null}
                <View style={[styles.readinessBanner, readyFor5v5 ? styles.readyOk : styles.readyWarn]}>
                  {readyFor5v5 ? (
                    <BadgeCheck size={18} color={colors.success} />
                  ) : (
                    <ShieldAlert size={18} color={colors.goldHighlight} />
                  )}
                  <Text style={styles.readinessText}>
                    {readyFor5v5
                      ? isAr
                        ? `الفريق جاهز لبطولات 5v5 (${verifiedMainCount} لاعبين موثقين)`
                        : `Ready for 5v5 tournaments (${verifiedMainCount} verified main players)`
                      : isAr
                        ? `محتاج ${5 - verifiedMainCount} لاعب موثق إضافي للتسجيل في بطولات 5v5`
                        : `Need ${5 - verifiedMainCount} more verified main player(s) for 5v5`}
                  </Text>
                </View>

                {/* Invite Code */}
                {team.inviteCode ? (
                  <View style={styles.inviteBox}>
                    <View style={styles.flex}>
                      <Text style={styles.inviteLabel}>{isAr ? 'كود دعوة الأعضاء' : 'Squad Invite Code'}</Text>
                      <Text numeric style={styles.inviteCode}>{team.inviteCode}</Text>
                    </View>
                    <Pressable onPress={() => void copyCode()} style={styles.iconBtn} accessibilityLabel="Copy invite code">
                      <Copy size={16} color={colors.goldHighlight} />
                    </Pressable>
                    {isCaptain ? (
                      <Pressable
                        onPress={() => void handleRegenerate()}
                        disabled={busy}
                        style={styles.iconBtn}
                        accessibilityLabel="Regenerate invite code"
                      >
                        <RefreshCw size={16} color={colors.text} />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </GradientCard>

              {/* Roster */}
              <View style={styles.sectionHead}>
                <Users size={16} color={colors.goldHighlight} />
                <Text style={styles.sectionTitle}>
                  {isAr ? `تشكيلة الفريق (${team.members.length})` : `Team Roster (${team.members.length})`}
                </Text>
              </View>

              <GradientCard contentStyle={styles.rosterCard}>
                {team.members.map((m, idx) => (
                  <View key={m.userId} style={[styles.memberRow, idx > 0 && styles.memberDivider]}>
                    <View style={styles.flex}>
                      <View style={styles.nameRow}>
                        {m.memberRole === 'captain' ? <Crown size={14} color={colors.goldHighlight} /> : null}
                        <Text style={styles.memberName}>{m.displayName}</Text>
                      </View>
                      <Text style={m.isVerified ? styles.verifiedTag : styles.unverifiedTag}>
                        {m.isVerified
                          ? isAr ? 'موثق موسمياً ✓' : 'Seasonally Verified ✓'
                          : isAr ? 'غير موثق' : 'Unverified'}
                      </Text>
                    </View>

                    {isCaptain && m.userId !== userId ? (
                      <View style={styles.memberActions}>
                        <Pressable
                          onPress={() => handleTransfer(m.userId, m.displayName)}
                          disabled={busy}
                          style={styles.smallBtn}
                        >
                          <Crown size={14} color={colors.goldHighlight} />
                        </Pressable>
                        <Pressable
                          onPress={() => handleRemove(m.userId, m.displayName)}
                          disabled={busy}
                          style={[styles.smallBtn, styles.dangerBtn]}
                        >
                          <UserMinus size={14} color={colors.danger} />
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                ))}
              </GradientCard>

              {/* Leave / Disband */}
              {isCaptain ? (
                <Pressable onPress={handleDisband} disabled={busy} style={styles.dangerAction}>
                  <Trash2 size={16} color={colors.danger} />
                  <Text style={styles.dangerActionText}>{isAr ? 'حل الفريق نهائياً' : 'Disband Team'}</Text>
                </Pressable>
              ) : isMember ? (
                <Pressable onPress={handleLeave} disabled={busy} style={styles.dangerAction}>
                  <LogOut size={16} color={colors.danger} />
                  <Text style={styles.dangerActionText}>{isAr ? 'مغادرة الفريق' : 'Leave Team'}</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  block: { padding: spacing.lg, gap: spacing.md },
  desc: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  readinessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  readyOk: { backgroundColor: colors.successMuted, borderColor: colors.success },
  readyWarn: { backgroundColor: colors.goldMuted, borderColor: 'rgba(245,158,11,0.45)' },
  readinessText: { flex: 1, color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  inviteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.72)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  inviteLabel: { color: colors.textSecondary, fontSize: 11, textAlign: 'left' },
  inviteCode: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.black, letterSpacing: 1.5, textAlign: 'left' },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  rosterCard: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  memberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, gap: spacing.sm },
  memberDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  memberName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  verifiedTag: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, marginTop: 2, textAlign: 'left' },
  unverifiedTag: { color: colors.warning, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, marginTop: 2, textAlign: 'left' },
  memberActions: { flexDirection: 'row', gap: spacing.xs },
  smallBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtn: { backgroundColor: colors.dangerMuted, borderColor: 'rgba(239,68,68,0.4)' },
  dangerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: radius.md,
    backgroundColor: colors.dangerMuted,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  dangerActionText: { color: colors.danger, fontSize: fontSize.sm, fontWeight: fontWeight.black },
});
