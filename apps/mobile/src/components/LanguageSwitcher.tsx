import { LOCALES, type Locale } from '@abouelela/shared';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';

export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { locale, changeLocale, switching } = useLocale();

  return (
    <View style={styles.wrap}>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {LOCALES.map((code: Locale) => {
          const selected = code === locale;
          return (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled: switching }}
              disabled={switching}
              onPress={() => void changeLocale(code)}
              style={[styles.option, selected && styles.optionSelected]}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{t(`language.${code}`)}</Text>
            </Pressable>
          );
        })}
      </View>
      {switching ? (
        <View style={styles.status}>
          <ActivityIndicator color={colors.primary} size="small" />
          <Text style={styles.hint}>{t('language.switching')}</Text>
        </View>
      ) : (
        <Text style={styles.hint}>{t('profile.languageHint')}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  option: { flex: 1, paddingVertical: spacing.sm, borderRadius: radius.sm, alignItems: 'center' },
  optionSelected: { backgroundColor: colors.goldHighlight },
  optionText: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
  optionTextSelected: { color: colors.background },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'left' },
});
