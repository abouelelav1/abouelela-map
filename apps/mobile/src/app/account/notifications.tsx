import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { formatHour, nextHour, PREFERENCE_CATEGORIES, type NotificationPrefs, type PreferenceCategory } from '@/domain/notifications/preferences';
import { useNotificationPrefs, useSaveNotificationPrefs } from '@/features/account/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const CATEGORY_TEXT: Record<PreferenceCategory, { ar: [string, string]; en: [string, string] }> = {
  tournaments: { ar: ['البطولات', 'تذكير قبل البطولة، والجدول جاهز، ونتايج الماتشات.'], en: ['Tournaments', 'Start reminders, bracket ready and match results.'] },
  social: { ar: ['المتابعين', 'لما حد يتابعك.'], en: ['Followers', 'When someone follows you.'] },
  support: { ar: ['الدعم الفني', 'ردود فريق الدعم على تذاكرك.'], en: ['Support', 'Replies to your tickets.'] },
  announcements: { ar: ['الأخبار والعروض', 'إعلانات MOBA PRO والعروض.'], en: ['News & offers', 'MOBA PRO announcements and offers.'] },
};

/** Push notification preferences per category and quiet hours. The in-app inbox always keeps everything. */
export default function NotificationSettingsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const prefs = useNotificationPrefs();
  const save = useSaveNotificationPrefs();

  let body: ReactNode;
  if (ready && !userId) {
    body = (
      <EmptyState
        icon="notifications-outline"
        title={isAr ? 'سجّل دخول الأول' : 'Sign in first'}
        message={isAr ? 'إعدادات الإشعارات للحسابات المسجلة.' : 'Notification settings are for signed-in accounts.'}
        actionLabel={isAr ? 'تسجيل الدخول' : 'Sign in'}
        onAction={() => router.push('/auth/login')}
      />
    );
  } else if (prefs.isError) {
    body = <ErrorState onRetry={() => void prefs.refetch()} />;
  } else if (!prefs.data) {
    body = <SkeletonList count={4} />;
  } else {
    const p = prefs.data;
    const set = (patch: Partial<NotificationPrefs>) => save.mutate({ ...p, ...patch });
    const quiet = p.quietStart !== null && p.quietEnd !== null;
    body = (
      <>
        <GradientCard contentStyle={styles.card}>
          <Text style={styles.title}>{isAr ? 'إشعارات الموبايل' : 'Push notifications'}</Text>
          <Text style={styles.muted}>
            {isAr
              ? 'اللي تقفله مش هيرن على موبايلك، بس هتلاقيه برضه في صندوق الإشعارات. إشعارات الحساب والهدايا بتوصل دايماً.'
              : 'What you turn off will not ring your phone, but it stays in your inbox. Account notices and gifts always arrive.'}
          </Text>
          {PREFERENCE_CATEGORIES.map((c) => {
            const [label, hint] = isAr ? CATEGORY_TEXT[c].ar : CATEGORY_TEXT[c].en;
            return (
              <View key={c} style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.label}>{label}</Text>
                  <Text style={styles.muted}>{hint}</Text>
                </View>
                <Switch
                  value={p[c]}
                  onValueChange={(v) => set({ [c]: v } as Partial<NotificationPrefs>)}
                  accessibilityLabel={label}
                  trackColor={{ true: colors.primary, false: colors.border }}
                  thumbColor={colors.text}
                />
              </View>
            );
          })}
        </GradientCard>

        <GradientCard contentStyle={styles.card}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.label}>{isAr ? 'ساعات الهدوء' : 'Quiet hours'}</Text>
              <Text style={styles.muted}>{isAr ? 'مفيش إشعارات بترن في الوقت ده (بتوقيت القاهرة).' : 'No ringing notifications during these hours (Cairo time).'}</Text>
            </View>
            <Switch
              value={quiet}
              onValueChange={(v) => set(v ? { quietStart: 23, quietEnd: 8 } : { quietStart: null, quietEnd: null })}
              accessibilityLabel={isAr ? 'ساعات الهدوء' : 'Quiet hours'}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.text}
            />
          </View>
          {quiet ? (
            <View style={styles.hours}>
              <HourStepper
                label={isAr ? 'من' : 'From'}
                value={p.quietStart as number}
                locale={locale}
                onChange={(h) => set({ quietStart: h })}
              />
              <HourStepper label={isAr ? 'لحد' : 'Until'} value={p.quietEnd as number} locale={locale} onChange={(h) => set({ quietEnd: h })} />
            </View>
          ) : null}
        </GradientCard>
        {save.isError ? <Text style={styles.error}>{isAr ? 'متحفظش. جرّب تاني.' : 'Not saved. Try again.'}</Text> : null}
      </>
    );
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={isAr ? 'إعدادات الإشعارات' : 'Notification settings'} />
          {body}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function HourStepper({ label, value, locale, onChange }: { label: string; value: number; locale: 'ar' | 'en'; onChange: (h: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.muted}>{label}</Text>
      <View style={styles.stepRow}>
        <Pressable onPress={() => onChange(nextHour(value, -1))} accessibilityRole="button" accessibilityLabel={`${label} -1`} style={styles.stepBtn}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.hour}>{formatHour(value, locale)}</Text>
        <Pressable onPress={() => onChange(nextHour(value, 1))} accessibilityRole="button" accessibilityLabel={`${label} +1`} style={styles.stepBtn}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { padding: spacing.md, gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm },
  error: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'center' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  hours: { flexDirection: 'row', gap: spacing.md },
  stepper: { flex: 1, gap: spacing.xs, alignItems: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  hour: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, minWidth: 64, textAlign: 'center' },
});
