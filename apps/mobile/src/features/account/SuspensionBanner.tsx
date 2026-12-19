import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { suspensionDaysLeft } from '@/domain/account/suspension';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

import { useAccountStatus } from './hooks';

/**
 * Shown only while the signed-in account is suspended. Plain layout with existing components;
 * Gemini owns the final styling. The server blocks the actions themselves (migration 021).
 */
export function SuspensionBanner() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const status = useAccountStatus();
  const s = status.data;
  if (!s?.suspended) return null;
  const days = suspensionDaysLeft(s);

  return (
    <GradientCard contentStyle={styles.card}>
      <View accessibilityRole="alert">
        <Text style={styles.title}>{isAr ? 'حسابك موقوف' : 'Your account is suspended'}</Text>
        <Text style={styles.body}>
          {days === null
            ? isAr
              ? 'موقوف لحد ما الفريق يراجعه.'
              : 'Suspended until the team reviews it.'
            : isAr
              ? `فاضل ${days} يوم على رجوع الحساب.`
              : `${days} day(s) left.`}
        </Text>
        {s.reason ? <Text style={styles.body}>{(isAr ? 'السبب: ' : 'Reason: ') + s.reason}</Text> : null}
        <Text style={styles.note}>
          {isAr
            ? 'تقدر تتصفح وتكلم الدعم، بس مش هتقدر تكسب أو تشتري أو تسجل في بطولات لحد ما الإيقاف يخلص.'
            : 'You can browse and contact Support, but cannot earn, buy or join tournaments until it ends.'}
        </Text>
      </View>
      <GradientButton label={isAr ? 'كلّم الدعم' : 'Contact Support'} variant="ghost" onPress={() => router.push('/support' as Href)} />
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm, borderColor: colors.danger, borderWidth: 1 },
  title: { color: colors.danger, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  body: { color: colors.text, fontSize: fontSize.sm },
  note: { color: colors.textSecondary, fontSize: fontSize.xs },
});
