import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { BadgeCheck, CalendarClock, Camera, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  fetchPlayerVerification,
  SEASON_VERIFICATION_DAYS,
  submitPlayerVerification,
  type VerificationSummary,
} from '@/services/verification/verificationService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const ROLES = [
  { id: 'exp', ar: 'EXP Lane', en: 'EXP Lane' },
  { id: 'gold', ar: 'Gold Lane', en: 'Gold Lane' },
  { id: 'mid', ar: 'Mid Lane', en: 'Mid Lane' },
  { id: 'jungle', ar: 'Jungle', en: 'Jungle' },
  { id: 'roam', ar: 'Roam', en: 'Roam' },
] as const;

export default function PlayerVerificationScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();

  const [summary, setSummary] = useState<VerificationSummary | null>(null);
  const [mlbbPlayerId, setMlbbPlayerId] = useState('');
  const [mlbbServerId, setMlbbServerId] = useState('');
  const [totalMatches, setTotalMatches] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [favoriteHeroesText, setFavoriteHeroesText] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void fetchPlayerVerification(userId).then((res) => {
      setSummary(res);
      if (res.record) {
        setMlbbPlayerId(res.record.mlbbPlayerId);
        setMlbbServerId(res.record.mlbbServerId);
        setTotalMatches(String(res.record.totalMatches));
        setSelectedRoles(res.record.preferredRoles);
        setFavoriteHeroesText(res.record.favoriteHeroIds.join(', '));
        setScreenshotUrl(res.record.screenshotUrl);
      }
    });
  }, [userId]);

  const toggleRole = (roleId: string) => {
    void Haptics.selectionAsync();
    setSelectedRoles((prev) => (prev.includes(roleId) ? prev.filter((r) => r !== roleId) : [...prev, roleId]));
  };

  const handleSubmit = async () => {
    if (!mlbbPlayerId.trim() || !mlbbServerId.trim() || !totalMatches.trim()) {
      Alert.alert(
        isAr ? 'بيانات ناقصة' : 'Missing Details',
        isAr ? 'من فضلك اكتب الـ Player ID والسيرفر وإجمالي المباريات.' : 'Please enter your Player ID, Server ID, and total matches.',
      );
      return;
    }
    if (!screenshotUrl.trim()) {
      Alert.alert(
        isAr ? 'صورة البروفايل مطلوبة' : 'Profile Screenshot Required',
        isAr
          ? 'ارفق رابط سكرين شوت بروفايلك داخل اللعبة عشان نقدر نراجع ونوثّق الحساب لمدة 90 يوم.'
          : 'Please attach your in-game profile screenshot URL so we can verify your account for 90 days.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const heroIds = favoriteHeroesText
        .split(/[,،]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const next = await submitPlayerVerification({
        userId,
        mlbbPlayerId,
        mlbbServerId,
        totalMatches: Number(totalMatches) || 0,
        preferredRoles: selectedRoles,
        favoriteHeroIds: heroIds,
        screenshotUrl,
      });
      setSummary(next);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        isAr ? 'تم إرسال طلب التوثيق' : 'Verification Submitted',
        isAr
          ? 'طلبك قيد المراجعة الآن. بمجرد الموافقة هيتفعّل توثيق الموسم لمدة 90 يوم.'
          : 'Your request is now under review. Once approved, your seasonal verification lasts 90 days.',
      );
    } catch (error) {
      Alert.alert(isAr ? 'حصل خطأ' : 'Error', error instanceof Error ? error.message : String(error));
    } finally {
      setSubmitting(false);
    }
  };

  const status = summary?.effectiveStatus ?? 'unverified';

  return (
    <Screen title={isAr ? 'توثيق حساب اللاعب (موسمي)' : 'Seasonal Player Verification'}>
      <GradientCard variant="highlight" contentStyle={styles.statusCard}>
        <View style={styles.statusHeader}>
          {status === 'approved' ? (
            <BadgeCheck size={24} color={colors.success} />
          ) : status === 'expired' ? (
            <CalendarClock size={24} color={colors.danger} />
          ) : (
            <ShieldCheck size={24} color={colors.goldHighlight} />
          )}
          <View style={styles.flex}>
            <Text style={styles.statusTitle}>
              {status === 'approved'
                ? isAr
                  ? `حساب موثّق — متبقي ${summary?.daysRemaining ?? 0} يوم`
                  : `Verified — ${summary?.daysRemaining ?? 0} days left`
                : status === 'pending'
                  ? isAr
                    ? 'طلبك قيد المراجعة'
                    : 'Verification Pending Review'
                  : status === 'expired'
                    ? isAr
                      ? 'انتهى توثيق الموسم — جدد الآن'
                      : 'Season Verification Expired — Renew Now'
                    : isAr
                      ? `توثيق كل موسم (${SEASON_VERIFICATION_DAYS} يوم)`
                      : `Seasonal Verification (${SEASON_VERIFICATION_DAYS} Days)`}
            </Text>
            <Text style={styles.muted}>
              {isAr
                ? 'ارفع سكرين شوت بروفايلك داخل اللعبة (ID + السيرفر + إجمالي الأجيام) لتأكيد هويتك في البطولات، ويتجدد كل 90 يوم.'
                : 'Submit your in-game profile screenshot (ID + Server + Total Matches) to unlock verified badges & tournaments. Renews every 90 days.'}
            </Text>
          </View>
        </View>
      </GradientCard>

      <GradientCard contentStyle={styles.formCard}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.label}>{isAr ? 'Player ID' : 'Player ID'}</Text>
            <TextInput
              value={mlbbPlayerId}
              onChangeText={setMlbbPlayerId}
              placeholder="123456789"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              style={styles.input}
            />
          </View>
          <View style={styles.serverBox}>
            <Text style={styles.label}>{isAr ? 'السيرفر' : 'Server'}</Text>
            <TextInput
              value={mlbbServerId}
              onChangeText={setMlbbServerId}
              placeholder="4021"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              style={styles.input}
            />
          </View>
        </View>

        <View>
          <Text style={styles.label}>{isAr ? 'إجمالي المباريات (Total Matches)' : 'Total Matches'}</Text>
          <TextInput
            value={totalMatches}
            onChangeText={setTotalMatches}
            placeholder="2450"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            style={styles.input}
          />
        </View>

        <View style={styles.sectionGap}>
          <Text style={styles.label}>{isAr ? 'الرولات اللي بتلعبها' : 'Preferred Roles'}</Text>
          <View style={styles.chipsWrap}>
            {ROLES.map((r) => {
              const active = selectedRoles.includes(r.id);
              return (
                <Pressable
                  key={r.id}
                  onPress={() => toggleRole(r.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  {active ? <CheckCircle2 size={14} color={colors.goldHighlight} /> : null}
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{isAr ? r.ar : r.en}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Text style={styles.label}>{isAr ? 'أبطالك الأساسيين (مثال: Hayabusa, Tigreal)' : 'Main Heroes (e.g. Hayabusa, Tigreal)'}</Text>
          <TextInput
            value={favoriteHeroesText}
            onChangeText={setFavoriteHeroesText}
            placeholder={isAr ? 'اكتب أسماء أبطالك مفصولة بفاصلة' : 'Comma-separated hero names'}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <View>
          <View style={styles.labelRow}>
            <Camera size={15} color={colors.goldHighlight} />
            <Text style={styles.label}>{isAr ? 'رابط سكرين شوت البروفايل' : 'Profile Screenshot URL'}</Text>
          </View>
          <TextInput
            value={screenshotUrl}
            onChangeText={setScreenshotUrl}
            placeholder="https://..."
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            keyboardType="url"
            style={styles.input}
          />
          <Text style={styles.hint}>
            {isAr
              ? 'تأكد إن السكرين شوت واضح فيه الـ ID والسيرفر وعدد الأجيام الكلي.'
              : 'Make sure your Player ID, Server ID, and Total Matches are clearly visible.'}
          </Text>
        </View>

        <GradientButton
          label={
            submitting
              ? isAr
                ? 'جاري الإرسال...'
                : 'Submitting...'
              : status === 'expired'
                ? isAr
                  ? 'تجديد التوثيق للموسم الجديد'
                  : 'Renew Verification for New Season'
                : isAr
                  ? 'إرسال طلب التوثيق'
                  : 'Submit Verification'
          }
          onPress={() => void handleSubmit()}
          disabled={submitting}
        />
      </GradientCard>

      <View style={styles.noteRow}>
        <ShieldAlert size={15} color={colors.textSecondary} />
        <Text style={styles.noteText}>
          {isAr
            ? 'MOBA PRO لا يطلب كلمة سر حسابك أبداً. التوثيق يتم فقط بصورة البروفايل.'
            : 'MOBA PRO never asks for your game password. Verification uses profile screenshot only.'}
        </Text>
      </View>

      <Pressable onPress={() => router.back()} style={styles.backLink}>
        <Text style={styles.muted}>{isAr ? 'رجوع للملف الشخصي' : 'Back to Profile'}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  statusCard: { padding: spacing.lg },
  statusHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  statusTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, marginBottom: 4, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  formCard: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  serverBox: { width: 110 },
  label: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, marginBottom: 6, textAlign: 'left' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
  },
  sectionGap: { gap: spacing.xs },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { borderColor: colors.goldHighlight, backgroundColor: colors.primaryMuted },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.text },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: 6, textAlign: 'left' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  noteText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  backLink: { alignItems: 'center', paddingVertical: spacing.sm },
});
