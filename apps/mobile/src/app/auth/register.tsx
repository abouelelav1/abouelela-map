import { Link } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { FormField } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { NAME_MAX, hasErrors, normalizeEmail, validateRegister, type FormErrors, type RegisterForm } from '@/domain/account/validation';
import { finishAuth } from '@/features/account/useAuthRedirect';
import { useLocale } from '@/hooks/useLocale';
import { getAuthService, toAuthFailure, type AuthErrorCode } from '@/services/auth/authService';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

import { authStyles as styles } from '@/features/account/authStyles';

export default function RegisterScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const auth = getAuthService();
  const [form, setForm] = useState<RegisterForm>({ displayName: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<FormErrors<RegisterForm>>({});
  const [failure, setFailure] = useState<AuthErrorCode | null>(auth.available ? null : 'unavailable');
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  const set = (key: keyof RegisterForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const err = (key: keyof RegisterForm) => (errors[key] ? t(`account.errors.${errors[key]}`) : null);

  const submit = async () => {
    const next = validateRegister(form);
    setErrors(next);
    if (hasErrors(next) || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const { needsConfirmation } = await auth.signUp({ email: form.email, password: form.password, displayName: form.displayName, locale });
      if (needsConfirmation) setConfirmEmail(normalizeEmail(form.email));
      else finishAuth();
    } catch (error) {
      setFailure(toAuthFailure(error).code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <BackHeader title={t('account.registerTitle')} subtitle={t('account.registerSubtitle')} />
            {confirmEmail ? (
              <GradientCard variant="highlight" contentStyle={local.confirm}>
                <MailCheck size={36} color={colors.success} />
                <Text style={local.confirmTitle}>{t('account.checkEmailTitle')}</Text>
                <Text style={local.confirmBody}>{t('account.checkEmailBody', { email: confirmEmail })}</Text>
                <Link href="/auth/login" replace style={styles.link}>
                  {t('account.login')}
                </Link>
              </GradientCard>
            ) : (
              <GradientCard contentStyle={styles.card}>
                <FormField label={t('account.displayName')} value={form.displayName} onChangeText={set('displayName')} error={err('displayName')} hint={t('account.displayNameHint')} maxLength={NAME_MAX + 8} autoComplete="nickname" returnKeyType="next" />
                <FormField label={t('account.email')} value={form.email} onChangeText={set('email')} error={err('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" ltr returnKeyType="next" />
                <FormField label={t('account.password')} value={form.password} onChangeText={set('password')} error={err('password')} hint={t('account.passwordHint')} secure autoComplete="new-password" textContentType="newPassword" ltr returnKeyType="next" />
                <FormField label={t('account.confirmPassword')} value={form.confirmPassword} onChangeText={set('confirmPassword')} error={err('confirmPassword')} secure autoComplete="new-password" textContentType="newPassword" ltr returnKeyType="go" onSubmitEditing={() => void submit()} />
                {failure ? (
                  <Text style={styles.failure} accessibilityLiveRegion="assertive">
                    {t(`account.errors.${failure}`)}
                  </Text>
                ) : null}
                <GradientButton label={busy ? t('common.loading') : t('account.createAccount')} onPress={() => void submit()} disabled={busy || !auth.available} />
                <Text style={local.terms}>{t('account.terms')}</Text>
              </GradientCard>
            )}
            <View style={styles.switch}>
              <Text style={styles.muted}>{t('account.haveAccount')}</Text>
              <Link href="/auth/login" replace style={styles.link}>
                {t('account.login')}
              </Link>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const local = StyleSheet.create({
  confirm: { padding: spacing.xl, gap: spacing.md, alignItems: 'center' },
  confirmTitle: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black },
  confirmBody: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  terms: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
});
