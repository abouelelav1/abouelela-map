import { Eye, EyeOff } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';

import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { Text } from './AppText';

interface FormFieldProps extends Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'autoComplete' | 'keyboardType' | 'textContentType' | 'autoCapitalize' | 'onSubmitEditing' | 'returnKeyType' | 'maxLength' | 'inputMode'> {
  label: string;
  /** Translated error; shown in red under the field and announced to screen readers. */
  error?: string | null;
  hint?: string;
  secure?: boolean;
  /** Left-to-right content (e-mail, IDs) stays LTR even in Arabic. */
  ltr?: boolean;
  trailing?: ReactNode;
}

/** Labelled text input with error / hint, password reveal and RTL-aware alignment. */
export function FormField({ label, error, hint, secure, ltr, trailing, ...input }: FormFieldProps) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.focused, Boolean(error) && styles.errorBox]}>
        <TextInput
          {...input}
          secureTextEntry={secure && hidden}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }, ltr && { writingDirection: 'ltr' }]}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('account.showPassword') : t('account.hidePassword')}
            hitSlop={8}
            style={styles.eye}
          >
            {hidden ? <Eye size={18} color={colors.textSecondary} /> : <EyeOff size={18} color={colors.textSecondary} />}
          </Pressable>
        ) : null}
        {trailing}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  focused: { borderColor: colors.primaryHover },
  errorBox: { borderColor: colors.danger },
  input: { flex: 1, color: colors.text, fontSize: fontSize.md, paddingVertical: spacing.sm + 2 },
  eye: { padding: spacing.xs },
  error: { color: colors.danger, fontSize: fontSize.xs, textAlign: 'left' },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
});
