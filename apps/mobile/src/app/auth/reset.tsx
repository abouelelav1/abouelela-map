import * as Linking from 'expo-linking';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { FormField } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { parseRecoveryLink, validateNewPassword, type NewPasswordForm } from '@/domain/account/recovery';
import type { FieldError } from '@/domain/account/validation';
import { authStyles } from '@/features/account/authStyles';
import { finishAuth } from '@/features/account/useAuthRedirect';
import { getAuthService, toAuthFailure, type AuthErrorCode } from '@/services/auth/authService';
import { colors } from '@/theme';

type Phase = 'checking' | 'ready' | 'invalid' | 'done';

/**
 * Target of the reset e-mail (mobapro://auth/reset…). It signs in with the recovery link, then
 * lets the player choose a new password. Works with the implicit (#tokens) and PKCE (?code) flows.
 * `?via=code`: the player already signed in with the e-mailed code on /auth/forgot.
 */
export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const auth = getAuthService();
  const url = Linking.useURL();
  const { via } = useLocalSearchParams<{ via?: string }>();
  const viaCode = via === 'code';
  const handled = useRef<string | null>(null);
  const [phase, setPhase] = useState<Phase>('checking');
  const [failure, setFailure] = useState<AuthErrorCode | null>(auth.available ? null : 'unavailable');
  const [form, setForm] = useState<NewPasswordForm>({ password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof NewPasswordForm, FieldError>>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (viaCode && auth.available) {
      setPhase('ready');
      return;
    }
    if (!auth.available) {
      setPhase('invalid');
      return;
    }
    let alive = true;
    void (async () => {
      const link = url ?? (await Linking.getInitialURL());
      if (!alive || !link || handled.current === link) {
        if (alive && !link) setPhase((p) => (p === 'checking' ? 'invalid' : p));
        return;
      }
      handled.current = link;
      try {
        await auth.beginRecovery(parseRecoveryLink(link));
        if (alive) setPhase('ready');
      } catch (e) {
        if (!alive) return;
        setFailure(toAuthFailure(e).code);
        setPhase('invalid');
      }
    })();
    return () => {
      alive = false;
    };
  }, [auth, url, viaCode]);

  const set = (key: keyof NewPasswordForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async () => {
    const next = validateNewPassword(form);
    setErrors(next);
    if (Object.keys(next).length > 0 || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await auth.updatePassword(form.password);
      setPhase('done');
      setTimeout(finishAuth, 1200);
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
            <BackHeader title={t('account.resetTitle')} subtitle={t('account.resetSubtitle')} />
            <GradientCard contentStyle={authStyles.card}>
              {phase === 'checking' ? (
                <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator color={colors.goldHighlight} />
                  <Text style={authStyles.muted}>{t('account.resetChecking')}</Text>
                </View>
              ) : phase === 'invalid' ? (
                <>
                  <Text style={authStyles.failure} accessibilityLiveRegion="assertive">
                    {t(`account.errors.${failure ?? 'reset_link_invalid'}`)}
                  </Text>
                  <Link href="/auth/forgot" replace style={authStyles.link}>
                    {t('account.requestNewLink')}
                  </Link>
                </>
              ) : phase === 'done' ? (
                <Text style={authStyles.success} accessibilityLiveRegion="polite">
                  {t('account.resetDone')}
                </Text>
              ) : (
                <>
                  <FormField
                    label={t('account.newPassword')}
                    value={form.password}
                    onChangeText={set('password')}
                    error={errors.password && t(`account.errors.${errors.password}`)}
                    hint={t('account.passwordHint')}
                    secure
                    autoComplete="new-password"
                    textContentType="newPassword"
                    ltr
                    returnKeyType="next"
                  />
                  <FormField
                    label={t('account.confirmPassword')}
                    value={form.confirm}
                    onChangeText={set('confirm')}
                    error={errors.confirm && t(`account.errors.${errors.confirm}`)}
                    secure
                    autoComplete="new-password"
                    textContentType="newPassword"
                    ltr
                    returnKeyType="go"
                    onSubmitEditing={() => void save()}
                  />
                  {failure ? (
                    <Text style={authStyles.failure} accessibilityLiveRegion="assertive">
                      {t(`account.errors.${failure}`)}
                    </Text>
                  ) : null}
                  <GradientButton label={busy ? t('common.loading') : t('account.savePassword')} onPress={() => void save()} disabled={busy} />
                </>
              )}
            </GradientCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}
