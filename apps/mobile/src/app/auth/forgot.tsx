import { Link, router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { FormField } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { resendWait } from '@/domain/account/recovery';
import { validateEmail, type FieldError } from '@/domain/account/validation';
import { SignUpOtpCard } from '@/features/account/SignUpOtpCard';
import { authStyles } from '@/features/account/authStyles';
import { getAuthService, toAuthFailure, type AuthErrorCode } from '@/services/auth/authService';

/**
 * Forgot password: sends a Supabase reset e-mail with a 6-digit code (and a link to /auth/reset).
 * The player types the code here, which signs them in, then sets a new password on /auth/reset.
 * Codes avoid e-mail apps that block `mobapro://` links. The confirmation is the same whether or
 * not the address has an account (no enumeration).
 */
export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const auth = getAuthService();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [error, setError] = useState<FieldError | null>(null);
  const [failure, setFailure] = useState<AuthErrorCode | null>(auth.available ? null : 'unavailable');
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const wait = resendWait(sentAt, now);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait]);

  const send = async () => {
    const emailError = validateEmail(email);
    setError(emailError);
    if (emailError || busy || wait > 0) return;
    setBusy(true);
    setFailure(null);
    try {
      await auth.sendPasswordReset(email);
      const at = Date.now();
      setSentAt(at);
      setNow(at);
    } catch (e) {
      setFailure(toAuthFailure(e).code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={authStyles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={authStyles.root}>
          <ScrollView contentContainerStyle={authStyles.content} keyboardShouldPersistTaps="handled">
            <BackHeader title={t('account.forgotTitle')} subtitle={t('account.forgotSubtitle')} />
            {sentAt !== null ? (
              <>
                <Text style={authStyles.success} accessibilityLiveRegion="polite">
                  {t('account.resetSent')}
                </Text>
                <SignUpOtpCard
                  purpose="recovery"
                  email={email}
                  onVerified={() => router.replace('/auth/reset?via=code' as Href)}
                  onChangeEmail={() => setSentAt(null)}
                />
              </>
            ) : (
            <GradientCard contentStyle={authStyles.card}>
              <FormField
                label={t('account.email')}
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setError(null);
                }}
                error={error ? t(`account.errors.${error}`) : undefined}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                ltr
                returnKeyType="send"
                onSubmitEditing={() => void send()}
              />
              {failure ? (
                <Text style={authStyles.failure} accessibilityLiveRegion="assertive">
                  {t(`account.errors.${failure}`)}
                </Text>
              ) : null}
              <GradientButton
                label={busy ? t('common.loading') : wait > 0 ? t('account.resendIn', { seconds: wait }) : t('account.sendResetLink')}
                onPress={() => void send()}
                disabled={busy || wait > 0 || !auth.available}
              />
            </GradientCard>
            )}
            <View style={authStyles.switch}>
              <Link href="/auth/login" replace style={authStyles.link}>
                {t('account.backToLogin')}
              </Link>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}
