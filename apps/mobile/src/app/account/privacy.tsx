import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, FormField, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { deleteAccountError, isDeleteConfirmation, PROFILE_VISIBILITIES, type PrivacySettings, type ProfileVisibility } from '@/domain/account/privacy';
import { validateEmail, validatePassword } from '@/domain/account/validation';
import { useDeleteAccount, usePrivacySettings, useRequestEmailChange, useUpdatePrivacy } from '@/features/account/hooks';
import { useBlockedPlayers, useSetBlock } from '@/features/moderation/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { confirmAction } from '@/lib/confirm';
import { getAuthService } from '@/services/auth/authService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const VISIBILITY_TEXT: Record<ProfileVisibility, { ar: [string, string]; en: [string, string] }> = {
  public: { ar: ['للكل', 'أي حد يشوف كارت اللاعب بتاعك.'], en: ['Everyone', 'Anyone can see your player card.'] },
  followers: { ar: ['المتابعين بس', 'اللي بيتابعوك بس يشوفوا الكارت.'], en: ['Followers only', 'Only people who follow you see your card.'] },
  private: { ar: ['محدش', 'الكارت مخفي، ومش هتظهر في الترتيب.'], en: ['Only me', 'Your card is hidden and you leave the leaderboard.'] },
};

const DELETE_ERRORS: Record<string, { ar: string; en: string }> = {
  team_captain: { ar: 'انت كابتن فريق فيه لاعبين. انقل الكابتنية أو احذف الفريق الأول.', en: 'You captain a team with members. Transfer captaincy or disband it first.' },
  active_tournament: { ar: 'انت مسجّل في بطولة شغالة. انسحب منها الأول.', en: 'You are in a running tournament. Withdraw first.' },
  admin_account: { ar: 'حسابات الأدمن بتتمسح من أدمن تاني.', en: 'Admin accounts are removed by another admin.' },
  offline: { ar: 'مفيش إنترنت. جرّب تاني.', en: 'No connection. Try again.' },
  unknown: { ar: 'حصلت مشكلة ومتمسحش حاجة. جرّب تاني.', en: 'Something went wrong; nothing was deleted. Try again.' },
};

/** Account & privacy: card visibility, activity, leaderboard, e-mail, password and account deletion. */
export default function PrivacySettingsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const privacy = usePrivacySettings();

  let body: ReactNode;
  if (ready && !userId) {
    body = (
      <EmptyState
        icon="lock-closed-outline"
        title={isAr ? 'سجّل دخول الأول' : 'Sign in first'}
        message={isAr ? 'إعدادات الخصوصية للحسابات المسجلة.' : 'Privacy settings are for signed-in accounts.'}
        actionLabel={isAr ? 'تسجيل الدخول' : 'Sign in'}
        onAction={() => router.push('/auth/login')}
      />
    );
  } else if (privacy.isError) {
    body = <ErrorState onRetry={() => void privacy.refetch()} />;
  } else if (!privacy.data) {
    body = <SkeletonList count={4} variant="detail" />;
  } else {
    body = (
      <>
        <VisibilitySection isAr={isAr} settings={privacy.data} />
        <BlockedSection isAr={isAr} />
        <EmailSection isAr={isAr} />
        <PasswordSection isAr={isAr} />
        <DeleteSection isAr={isAr} />
      </>
    );
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <BackHeader title={isAr ? 'الحساب والخصوصية' : 'Account & privacy'} />
            {body}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function ToggleRow({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.flex}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.muted}>{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.text}
      />
    </View>
  );
}

function VisibilitySection({ isAr, settings }: { isAr: boolean; settings: PrivacySettings }) {
  const update = useUpdatePrivacy();
  const set = (patch: Partial<PrivacySettings>) => update.mutate({ ...settings, ...patch });
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.title}>{isAr ? 'مين يشوف كارت اللاعب بتاعك؟' : 'Who can see your player card?'}</Text>
      {PROFILE_VISIBILITIES.map((v) => {
        const [label, hint] = isAr ? VISIBILITY_TEXT[v].ar : VISIBILITY_TEXT[v].en;
        const selected = settings.visibility === v;
        return (
          <Pressable
            key={v}
            onPress={() => set({ visibility: v })}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[styles.option, selected && styles.optionSelected]}
          >
            <View style={[styles.radio, selected && styles.radioOn]} />
            <View style={styles.flex}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.muted}>{hint}</Text>
            </View>
          </Pressable>
        );
      })}
      <ToggleRow
        label={isAr ? 'إخفاء نشاطي' : 'Hide my activity'}
        hint={isAr ? 'البطولات والسلسلة مش هتظهر للناس في الكارت.' : 'Tournaments and streak are hidden from others.'}
        value={settings.hideActivity}
        onChange={(v) => set({ hideActivity: v })}
      />
      <ToggleRow
        label={isAr ? 'أظهر في الترتيب' : 'Show me on the leaderboard'}
        hint={isAr ? 'اسمك يظهر في ترتيب الـ XP.' : 'Your name appears in the XP ranking.'}
        value={settings.showOnLeaderboard && settings.visibility !== 'private'}
        onChange={(v) => set({ showOnLeaderboard: v })}
      />
      {update.isError ? <Text style={styles.error}>{isAr ? 'متحفظش. جرّب تاني.' : 'Not saved. Try again.'}</Text> : null}
    </GradientCard>
  );
}

function BlockedSection({ isAr }: { isAr: boolean }) {
  const blocked = useBlockedPlayers();
  const unblock = useSetBlock();
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.title}>{isAr ? 'اللاعبين المحظورين' : 'Blocked players'}</Text>
      {blocked.isError && !blocked.data ? (
        <ErrorState onRetry={() => void blocked.refetch()} />
      ) : !blocked.data ? (
        <SkeletonList count={1} />
      ) : blocked.data.length === 0 ? (
        <Text style={styles.muted}>{isAr ? 'مفيش حد محظور. تقدر تحظر أي لاعب من الكارت بتاعه.' : 'Nobody is blocked. You can block a player from their card.'}</Text>
      ) : (
        blocked.data.map((p) => (
          <View key={p.playerNumber} style={styles.toggleRow}>
            <Text style={[styles.label, styles.flex]}>{p.displayName}</Text>
            <GradientButton
              label={isAr ? 'فك الحظر' : 'Unblock'}
              variant="ghost"
              disabled={unblock.isPending}
              onPress={() => unblock.mutate({ playerNumber: p.playerNumber, block: false })}
            />
          </View>
        ))
      )}
      {unblock.isError ? <Text style={styles.error}>{isAr ? 'متفكش. جرّب تاني.' : 'Not unblocked. Try again.'}</Text> : null}
    </GradientCard>
  );
}

function EmailSection({ isAr }: { isAr: boolean }) {
  const change = useRequestEmailChange();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    if (validateEmail(email)) {
      setError(isAr ? 'اكتب إيميل صحيح.' : 'Enter a valid e-mail.');
      return;
    }
    setError(null);
    change.mutate(email);
  };
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.title}>{isAr ? 'تغيير الإيميل' : 'Change e-mail'}</Text>
      {change.isSuccess ? (
        <Text style={styles.success}>
          {isAr ? 'بعتنا رسالة تأكيد للإيميل الجديد. التغيير بيتم بعد ما تأكده.' : 'We sent a confirmation to the new address. The change applies once you confirm it.'}
        </Text>
      ) : (
        <>
          <FormField
            label={isAr ? 'الإيميل الجديد' : 'New e-mail'}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            ltr
            error={error ?? (change.isError ? (isAr ? 'متغيرش. ممكن يكون الإيميل مستخدم.' : 'Not changed. The address may be in use.') : null)}
          />
          <GradientButton label={isAr ? 'ابعت التأكيد' : 'Send confirmation'} onPress={submit} disabled={change.isPending} />
        </>
      )}
    </GradientCard>
  );
}

function PasswordSection({ isAr }: { isAr: boolean }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const problem = validatePassword(password);
    if (problem) {
      setError(isAr ? 'الباسورد 8 حروف على الأقل وفيه حروف وأرقام.' : 'At least 8 characters with letters and numbers.');
      return;
    }
    if (password !== confirm) {
      setError(isAr ? 'الباسوردين مش زي بعض.' : 'Passwords do not match.');
      return;
    }
    setError(null);
    setState('saving');
    try {
      await getAuthService().updatePassword(password);
      setState('done');
      setPassword('');
      setConfirm('');
    } catch {
      setState('idle');
      setError(isAr ? 'متغيرش. جرّب تاني.' : 'Not changed. Try again.');
    }
  };
  return (
    <GradientCard contentStyle={styles.card}>
      <Text style={styles.title}>{isAr ? 'تغيير الباسورد' : 'Change password'}</Text>
      {state === 'done' ? <Text style={styles.success}>{isAr ? 'الباسورد اتغير.' : 'Password changed.'}</Text> : null}
      <FormField label={isAr ? 'الباسورد الجديد' : 'New password'} value={password} onChangeText={setPassword} secure ltr />
      <FormField label={isAr ? 'أكّد الباسورد' : 'Confirm password'} value={confirm} onChangeText={setConfirm} secure ltr error={error} />
      <GradientButton label={isAr ? 'غيّر الباسورد' : 'Change password'} onPress={() => void submit()} disabled={state === 'saving'} />
    </GradientCard>
  );
}

function DeleteSection({ isAr }: { isAr: boolean }) {
  const remove = useDeleteAccount();
  const [typed, setTyped] = useState('');
  const ready = isDeleteConfirmation(typed);
  const submit = async () => {
    const ok = await confirmAction(
      isAr ? 'متأكد؟ الحساب وكل بياناته (الكوينز، الكوزمتكس، الإنجازات، المتابعات) هتتمسح نهائي.' : 'Are you sure? Your account and all its data (Coins, cosmetics, achievements, follows) will be deleted for good.',
      { confirm: isAr ? 'امسح نهائي' : 'Delete forever', cancel: isAr ? 'إلغاء' : 'Cancel' },
    );
    if (!ok) return;
    remove.mutate(undefined, { onSuccess: () => router.replace('/') });
  };
  const err = remove.isError ? DELETE_ERRORS[deleteAccountError(remove.error)] : null;
  return (
    <GradientCard contentStyle={[styles.card, styles.danger]}>
      <Text style={[styles.title, styles.dangerText]}>{isAr ? 'مسح الحساب' : 'Delete account'}</Text>
      <Text style={styles.muted}>
        {isAr
          ? 'المسح نهائي ومينفعش يرجع: البروفايل، والكوينز والـ XP، والكوزمتكس، والإنجازات، والمتابعات، والإشعارات. المشتريات من جوجل بلاي مش بترجع فلوس من هنا.'
          : 'Deletion is permanent: profile, Coins and XP, cosmetics, achievements, follows and notifications. Google Play purchases are not refunded here.'}
      </Text>
      <FormField
        label={isAr ? 'اكتب "امسح" أو DELETE للتأكيد' : 'Type DELETE to confirm'}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        error={err ? (isAr ? err.ar : err.en) : null}
      />
      <GradientButton label={isAr ? 'امسح حسابي' : 'Delete my account'} variant="ghost" onPress={() => void submit()} disabled={!ready || remove.isPending} />
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { padding: spacing.md, gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm },
  success: { color: colors.success, fontSize: fontSize.sm },
  error: { color: colors.danger, fontSize: fontSize.sm },
  flex: { flex: 1 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 44,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.textSecondary },
  radioOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  danger: { borderColor: colors.danger, borderWidth: 1 },
  dangerText: { color: colors.danger },
});
