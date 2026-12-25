import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { useLocale } from '@/hooks/useLocale';
import { openLegalPage } from '@/lib/legal';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** Links to the terms of use and the privacy policy. */
export function LegalLinks() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  return (
    <View style={styles.row}>
      <Pressable onPress={() => openLegalPage('terms', locale)} accessibilityRole="link" style={styles.link}>
        <Text style={styles.text}>{isAr ? 'شروط الاستخدام' : 'Terms of use'}</Text>
      </Pressable>
      <Pressable onPress={() => openLegalPage('privacy', locale)} accessibilityRole="link" style={styles.link}>
        <Text style={styles.text}>{isAr ? 'سياسة الخصوصية' : 'Privacy policy'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.lg },
  link: { minHeight: 44, justifyContent: 'center' },
  text: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
