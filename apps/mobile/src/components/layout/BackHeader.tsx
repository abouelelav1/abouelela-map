import { router } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

interface BackHeaderProps {
  title?: string;
  subtitle?: string;
  accessory?: ReactNode;
}

/** Stack screen header: round back button (direction-aware), title/subtitle, trailing accessory. */
export function BackHeader({ title, subtitle, accessory }: BackHeaderProps) {
  const { t } = useTranslation();
  const Icon = isRTL() ? ArrowRight : ArrowLeft;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityRole="button"
        accessibilityLabel={t('heroDetail.back')}
        style={styles.back}
      >
        <Icon size={20} color={colors.text} />
      </Pressable>
      {title || subtitle ? (
        <View style={styles.text}>
          {title ? (
            <Text style={[styles.title, title.length > 18 && styles.long]} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      ) : (
        <View style={styles.text} />
      )}
      {accessory}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, textAlign: 'left' },
  long: { fontSize: fontSize.xl },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
});
