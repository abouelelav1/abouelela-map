import { Ionicons } from '@expo/vector-icons';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';

import { isRTL } from '@/lib/rtl';
import { colors, fontSize, spacing, tactical } from '@/theme';
import { bodyFont } from '@/theme/typography';
import { Text } from './AppText';

interface SearchBarProps extends Pick<TextInputProps, 'autoFocus' | 'onSubmitEditing' | 'returnKeyType'> {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  /** When set, the bar is a button (e.g. opens the global search modal) instead of an input. */
  onPress?: () => void;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function SearchBar({ value = '', onChangeText, placeholder, onPress, ref, ...inputProps }: SearchBarProps) {
  const { t } = useTranslation();
  const hint = placeholder ?? t('common.search');

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="search"
        accessibilityLabel={hint}
        style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
      >
        <Ionicons name="search" size={18} color={colors.textSecondary} />
        <Text style={styles.fakePlaceholder} numberOfLines={1}>
          {hint}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.bar}>
      <Ionicons name="search" size={18} color={colors.textSecondary} />
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={hint}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        style={[styles.input, bodyFont('500'), { textAlign: isRTL() ? 'right' : 'left' }]}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        accessibilityLabel={hint}
        {...inputProps}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText?.('')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('ui.clearSearch')}
        >
          <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: tactical.gunmetalDeep,
    borderColor: tactical.steel,
    borderWidth: 1.5,
    borderRadius: 4,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  pressed: { backgroundColor: tactical.gunmetal },
  input: { flex: 1, color: colors.text, fontSize: fontSize.md, paddingVertical: spacing.sm },
  fakePlaceholder: { flex: 1, color: colors.textMuted, fontSize: fontSize.md, textAlign: 'left' },
});
