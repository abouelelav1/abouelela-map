import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { FormField } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { hasErrors, normalizeEmail, validateLogin, type FormErrors, type LoginForm } from '@/domain/account/validation';
import { authStyles } from '@/features/account/authStyles';
import { SignUpOtpCard } from '@/features/account/SignUpOtpCard';
import { finishAuth } from '@/features/account/useAuthRedirect';
import { getAuthService, toAuthFailure, type AuthErrorCode } from '@/services/auth/authService';

export default function LoginScreen() {
  const { t } = useTranslation();
  const auth = getAuthService();
  const [form, setForm] = useState<LoginForm>({ email: '', password: '' });
  const [errors, setErrors] = useState<FormErrors<LoginForm>>({});
  const [failure, setFailure] = useState<AuthErrorCode | null>(auth.available ? null : 'unavailable');
  const [busy, setBusy] = useState(false);
  const [otpEmail, setOtpEmail] = useState<string | null>(null);

  const set = (key: keyof LoginForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async () => {
    const next = validateLogin(form);
    setErrors(next);
    if (hasErrors(next) || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await auth.signIn(form.email, form.password);
      finishAuth();
    } catch (error) {
      setFailure(toAuthFailure(error).code);
    } finally {
      setBusy(false);
    }
  };

  // Signed up but never entered the code: send a fresh one and show the code screen.
  const confirmWithCode = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await auth.resendSignUpOtp(form.email);
    } catch (error) {
      // While cooling down the last code is still valid, so the code screen opens anyway.
      const code = toAuthFailure(error).code;
      if (code !== 'rate_limited') {
        setFailure(code);
        setBusy(false);
        return;
      }
    }
    setBusy(false);
    setOtpEmail(normalizeEmail(form.email));
  };

  // The reset screen sends the e-mail; the typed address is carried over.
  const openForgot = () => router.push({ pathname: '/auth/forgot', params: form.email.trim() ? { email: form.email.trim() } : {} });

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <BackHeader title={t('account.loginTitle')} subtitle={t('account.loginSubtitle')} />
            {otpEmail ? (
              <SignUpOtpCard email={otpEmail} onVerified={finishAuth} onChangeEmail={() => setOtpEmail(null)} />
            ) : (
            <GradientCard contentStyle={styles.card}>
              <FormField label={t('account.email')} value={form.email} onChangeText={set('email')} error={errors.email && t(`account.errors.${errors.email}`)} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" ltr returnKeyType="next" />
              <FormField label={t('account.password')} value={form.password} onChangeText={set('password')} error={errors.password && t(`account.errors.${errors.password}`)} secure autoComplete="current-password" textContentType="password" ltr returnKeyType="go" onSubmitEditing={() => void submit()} />
              <Pressable onPress={openForgot} accessibilityRole="link" style={styles.forgot}>
                <Text style={styles.link}>{t('account.forgotPassword')}</Text>
              </Pressable>
              {failure ? (
                <Text style={styles.failure} accessibilityLiveRegion="assertive">
                  {t(`account.errors.${failure}`)}
                </Text>
              ) : null}
              {failure === 'email_not_confirmed' ? (
                <Pressable onPress={() => void confirmWithCode()} accessibilityRole="button" style={styles.forgot}>
                  <Text style={styles.link}>{t('account.otpEnterCode')}</Text>
                </Pressable>
              ) : null}
              <GradientButton label={busy ? t('common.loading') : t('account.login')} onPress={() => void submit()} disabled={busy || !auth.available} />
            </GradientCard>
            )}
            <View style={styles.switch}>
              <Text style={styles.muted}>{t('account.noAccount')}</Text>
              <Link href="/auth/register" replace style={styles.link}>
                {t('account.createAccount')}
              </Link>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = authStyles;
