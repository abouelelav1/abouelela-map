import * as Haptics from 'expo-haptics';
import { MailCheck } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { cooldownFromMessage, isCompleteOtp, normalizeOtp, OTP_MIN_LENGTH, resendSecondsLeft } from '@/domain/account/otp';
import { getAuthService, toAuthFailure, type AuthErrorCode } from '@/services/auth/authService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

interface Props {
  email: string;
  /** Called once the code is verified and the player is signed in. */
  onVerified: () => void;
  /** Go back to the form to fix the e-mail. */
  onChangeEmail: () => void;
  /** `signup` confirms a new account; `recovery` signs in with the password-reset code. */
  purpose?: 'signup' | 'recovery';
}

/**
 * Sign-up confirmation by e-mail code: six boxes fed by one hidden input (paste, SMS-style
 * autofill and Arabic-Indic digits work), auto-submit when complete, resend with a cooldown
 * that follows the server's own wait time.
 */
export function SignUpOtpCard({ email, onVerified, onChangeEmail, purpose = 'signup' }: Props) {
  const { t } = useTranslation();
  const auth = getAuthService();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<AuthErrorCode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(() => Date.now());
  const [cooldown, setCooldown] = useState<number | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = resendSecondsLeft(lastSentAt, now, cooldown);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [secondsLeft]);

  const verify = async (value: string) => {
    if (busy || !isCompleteOtp(value)) return;
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      await (purpose === 'recovery' ? auth.verifyRecoveryOtp(email, value) : auth.verifySignUpOtp(email, value));
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onVerified();
    } catch (error) {
      setFailure(toAuthFailure(error).code);
      setCode('');
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const onChange = (raw: string) => {
    const next = normalizeOtp(raw);
    setCode(next);
    setFailure(null);
    if (next.length === OTP_MIN_LENGTH) void verify(next);
  };

  const resend = async () => {
    if (busy || secondsLeft > 0) return;
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      await (purpose === 'recovery' ? auth.sendPasswordReset(email) : auth.resendSignUpOtp(email));
      setCooldown(undefined);
      setLastSentAt(Date.now());
      setNow(Date.now());
      setNotice(t('account.otpResent'));
    } catch (error) {
      const failed = toAuthFailure(error);
      const wait = cooldownFromMessage(failed.message);
      if (failed.code === 'rate_limited' && wait !== null) {
        setCooldown(wait);
        setLastSentAt(Date.now());
        setNow(Date.now());
      }
      setFailure(failed.code);
    } finally {
      setBusy(false);
    }
  };

  const boxes = Array.from({ length: OTP_MIN_LENGTH }, (_, i) => code[i] ?? '');

  return (
    <GradientCard variant="highlight" contentStyle={styles.card}>
      <MailCheck size={36} color={colors.goldHighlight} />
      <Text style={styles.title}>{purpose === 'recovery' ? t('account.resetCodeTitle') : t('account.otpTitle')}</Text>
      <Text style={styles.body}>{t('account.otpBody', { email })}</Text>

      <Pressable
        onPress={() => input.current?.focus()}
        style={styles.boxes}
        accessibilityRole="none"
        accessibilityLabel={t('account.otpLabel')}
      >
        {boxes.map((digit, i) => {
          const active = i === Math.min(code.length, OTP_MIN_LENGTH - 1) && !busy;
          return (
            <View key={i} style={[styles.box, active && styles.boxActive, failure === 'otp_invalid' && styles.boxError]}>
              <Text numeric style={styles.digit}>
                {digit}
              </Text>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        ref={input}
        value={code}
        onChangeText={onChange}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        maxLength={10}
        style={styles.hidden}
        accessibilityLabel={t('account.otpLabel')}
        onSubmitEditing={() => void verify(code)}
      />

      {failure ? (
        <Text style={styles.failure} accessibilityLiveRegion="assertive">
          {t(`account.errors.${failure}`)}
        </Text>
      ) : notice ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      <GradientButton
        label={busy ? t('common.loading') : t('account.otpVerify')}
        onPress={() => void verify(code)}
        disabled={busy || !isCompleteOtp(code)}
      />

      <View style={styles.row}>
        <Pressable onPress={() => void resend()} disabled={busy || secondsLeft > 0} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.link, (busy || secondsLeft > 0) && styles.linkDisabled]}>
            {secondsLeft > 0 ? t('account.otpResendIn', { seconds: secondsLeft }) : t('account.otpResend')}
          </Text>
        </Pressable>
        <Text style={styles.dot}>·</Text>
        <Pressable onPress={onChangeEmail} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.link}>{t('account.otpChangeEmail')}</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>{t('account.otpSpamHint')}</Text>
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.xl, gap: spacing.md, alignItems: 'center' },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'center' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  // Codes read left-to-right in both languages.
  boxes: { flexDirection: 'row', direction: 'ltr', gap: spacing.sm, marginTop: spacing.sm },
  box: {
    width: 44,
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.5, shadowRadius: 8, elevation: 4 },
  boxError: { borderColor: colors.danger },
  digit: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  failure: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'center' },
  notice: { color: colors.success, fontSize: fontSize.sm, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { color: colors.primaryHover, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  linkDisabled: { color: colors.textSecondary },
  dot: { color: colors.textSecondary },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
});
