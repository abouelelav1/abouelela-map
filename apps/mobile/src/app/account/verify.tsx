import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { BadgeCheck, CalendarClock, Camera, CheckCircle2, ImagePlus, Plus, ShieldAlert, ShieldCheck, ShieldX, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { showDialog } from '@/lib/dialog';
import { HeroPickerSheet } from '@/components/HeroPicker';
import { Screen } from '@/components/layout/Screen';
import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { useHeroesByIds } from '@/db';
import {
  validateVerificationForm,
  VERIFICATION_LIMITS,
  type VerificationFieldError,
  type VerificationFormErrors,
  type VerificationFormValues,
  type VerificationSubmitError,
} from '@/domain/verification/verificationForm';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  fetchPlayerVerification,
  SEASON_VERIFICATION_DAYS,
  submitPlayerVerification,
  VerificationSubmitFailure,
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

const FIELD_MESSAGES: Record<VerificationFieldError, { ar: string; en: string }> = {
  required: { ar: 'مطلوب.', en: 'Required.' },
  invalid_player_id: { ar: 'الـ Player ID أرقام بس (من 4 لـ 20 رقم).', en: 'Player ID is 4–20 digits.' },
  invalid_server_id: { ar: 'السيرفر أرقام بس (من 2 لـ 10 أرقام).', en: 'Server ID is 2–10 digits.' },
  invalid_matches: { ar: 'اكتب عدد المباريات زي ما هو في البروفايل.', en: 'Enter the match count shown on your profile.' },
  too_many_roles: { ar: `اختار لحد ${VERIFICATION_LIMITS.maxRoles} رولات.`, en: `Pick up to ${VERIFICATION_LIMITS.maxRoles} roles.` },
  too_many_heroes: { ar: `اختار لحد ${VERIFICATION_LIMITS.maxHeroes} أبطال.`, en: `Pick up to ${VERIFICATION_LIMITS.maxHeroes} heroes.` },
  screenshot_required: { ar: 'ارفع سكرين شوت البروفايل.', en: 'Upload your profile screenshot.' },
  screenshot_type: { ar: 'الصورة لازم تكون JPG أو PNG أو WebP.', en: 'Use a JPG, PNG or WebP image.' },
  screenshot_too_large: { ar: 'الصورة أكبر من 5 ميجا.', en: 'Image is larger than 5 MB.' },
};

const SUBMIT_MESSAGES: Record<VerificationSubmitError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج نت عشان ترفع الصورة وتبعت الطلب.', en: 'You need a connection to upload and submit.' },
  signed_out: { ar: 'سجّل دخول الأول عشان توثّق حسابك.', en: 'Sign in first to verify your account.' },
  pending_exists: { ar: 'عندك طلب لسه بيتراجع. استنى نتيجته.', en: 'You already have a request under review.' },
  account_taken: { ar: 'حساب MLBB ده موثّق بالفعل على بروفايل تاني. كلّم الدعم لو ده حسابك.', en: 'This MLBB account is already verified on another profile. Contact support if it is yours.' },
  upload_failed: { ar: 'رفع الصورة فشل. جرّب صورة تانية أو حاول تاني.', en: 'Upload failed. Try another image or try again.' },
  rejected_by_server: { ar: 'السيرفر رفض البيانات. راجعها وجرّب تاني.', en: 'The server rejected the details. Check them and try again.' },
  unknown: { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Something went wrong. Try again.' },
};

type Screenshot = NonNullable<VerificationFormValues['screenshot']>;

export default function PlayerVerificationScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();

  const [summary, setSummary] = useState<VerificationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [mlbbPlayerId, setMlbbPlayerId] = useState('');
  const [mlbbServerId, setMlbbServerId] = useState('');
  const [totalMatches, setTotalMatches] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [heroIds, setHeroIds] = useState<string[]>([]);
  const [screenshot, setScreenshot] = useState<Screenshot | null>(null);
  const [errors, setErrors] = useState<VerificationFormErrors>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const heroes = useHeroesByIds(heroIds);

  useEffect(() => {
    let alive = true;
    void fetchPlayerVerification(userId)
      .then((res) => {
        if (!alive) return;
        setSummary(res);
        if (res.record) {
          setMlbbPlayerId(res.record.mlbbPlayerId);
          setMlbbServerId(res.record.mlbbServerId);
          setTotalMatches(String(res.record.totalMatches));
          setSelectedRoles(res.record.preferredRoles.slice(0, VERIFICATION_LIMITS.maxRoles));
          setHeroIds(res.record.favoriteHeroIds.slice(0, VERIFICATION_LIMITS.maxHeroes));
        }
      })
      .catch(() => alive && setLoadFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [userId, attempt]);

  const retryLoad = () => {
    setLoadFailed(false);
    setLoading(true);
    setAttempt((n) => n + 1);
  };

  const status = summary?.effectiveStatus ?? 'unverified';
  // A new request is possible when unverified, rejected, expired, or in the renewal window.
  const canSubmit = status === 'unverified' || status === 'rejected' || status === 'expired' || (status === 'approved' && Boolean(summary?.needsSeasonalRenewal));
  const heroList = useMemo(() => heroIds.map((id) => heroes.data?.find((h) => h.id === id)).filter((h) => h !== undefined), [heroIds, heroes.data]);

  const toggleRole = (roleId: string) => {
    void Haptics.selectionAsync();
    setSelectedRoles((prev) => {
      if (prev.includes(roleId)) return prev.filter((r) => r !== roleId);
      if (prev.length >= VERIFICATION_LIMITS.maxRoles) return prev;
      return [...prev, roleId];
    });
  };

  const pickScreenshot = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showDialog(tx({ ar: 'محتاجين إذن الصور', en: 'Photo access needed' }), tx({ ar: 'اسمح للتطبيق يوصل للصور عشان تختار السكرين شوت.', en: 'Allow photo access to choose your screenshot.' }));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: false, exif: false });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setScreenshot({ uri: asset.uri, mimeType: asset.mimeType, fileSize: asset.fileSize });
    setErrors((e) => ({ ...e, screenshot: undefined }));
    void Haptics.selectionAsync();
  };

  const handleSubmit = async () => {
    const checked = validateVerificationForm({ mlbbPlayerId, mlbbServerId, totalMatches, roles: selectedRoles, heroIds, screenshot });
    if (!checked.ok) {
      setErrors(checked.errors);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const next = await submitPlayerVerification({ userId, form: checked.value });
      setSummary(next);
      setScreenshot(null);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showDialog(
        tx({ ar: 'تم إرسال طلب التوثيق', en: 'Verification submitted' }),
        tx({ ar: 'طلبك قيد المراجعة. بمجرد الموافقة هيتفعّل توثيق الموسم لمدة 90 يوم.', en: 'Your request is under review. Once approved, your seasonal verification lasts 90 days.' }),
      );
    } catch (error) {
      const code: VerificationSubmitError = error instanceof VerificationSubmitFailure ? error.code : 'unknown';
      showDialog(tx({ ar: 'مقدرناش نبعت الطلب', en: 'Could not submit' }), tx(SUBMIT_MESSAGES[code]));
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (key: keyof VerificationFormValues) => (errors[key] ? <Text style={styles.error}>{tx(FIELD_MESSAGES[errors[key]!])}</Text> : null);

  if (loadFailed) {
    return (
      <Screen title={isAr ? 'توثيق حساب اللاعب (موسمي)' : 'Seasonal Player Verification'}>
        <ErrorState onRetry={retryLoad} />
      </Screen>
    );
  }

  return (
    <Screen title={isAr ? 'توثيق حساب اللاعب (موسمي)' : 'Seasonal Player Verification'}>
      <GradientCard variant="highlight" contentStyle={styles.statusCard}>
        <View style={styles.statusHeader}>
          {loading ? (
            <ActivityIndicator color={colors.goldHighlight} />
          ) : status === 'approved' ? (
            <BadgeCheck size={24} color={colors.success} />
          ) : status === 'expired' ? (
            <CalendarClock size={24} color={colors.danger} />
          ) : status === 'rejected' ? (
            <ShieldX size={24} color={colors.danger} />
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
                  ? tx({ ar: 'طلبك قيد المراجعة', en: 'Verification pending review' })
                  : status === 'expired'
                    ? tx({ ar: 'انتهى توثيق الموسم — جدد الآن', en: 'Season verification expired — renew now' })
                    : status === 'rejected'
                      ? tx({ ar: 'الطلب اترفض — صحّح وابعت تاني', en: 'Request rejected — fix and resubmit' })
                      : isAr
                        ? `توثيق كل موسم (${SEASON_VERIFICATION_DAYS} يوم)`
                        : `Seasonal verification (${SEASON_VERIFICATION_DAYS} days)`}
            </Text>
            {status === 'rejected' && summary?.record?.reviewerNotes ? (
              <Text style={styles.reason}>
                {tx({ ar: 'السبب: ', en: 'Reason: ' })}
                {summary.record.reviewerNotes}
              </Text>
            ) : null}
            <Text style={styles.muted}>
              {tx({
                ar: 'ارفع سكرين شوت بروفايلك داخل اللعبة (ID + السيرفر + إجمالي الأجيام + الرولات + الأبطال) لتأكيد هويتك في البطولات، ويتجدد كل 90 يوم.',
                en: 'Upload your in-game profile screenshot (ID + Server + Total Matches + Roles + Main Heroes) to unlock verified badges & tournaments. Renews every 90 days.',
              })}
            </Text>
          </View>
        </View>
      </GradientCard>

      <GradientCard contentStyle={styles.formCard}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.label}>Player ID</Text>
            <TextInput
              value={mlbbPlayerId}
              onChangeText={setMlbbPlayerId}
              placeholder="123456789"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              editable={canSubmit}
              style={[styles.input, errors.mlbbPlayerId && styles.inputError]}
            />
            {fieldError('mlbbPlayerId')}
          </View>
          <View style={styles.serverBox}>
            <Text style={styles.label}>{tx({ ar: 'السيرفر', en: 'Server' })}</Text>
            <TextInput
              value={mlbbServerId}
              onChangeText={setMlbbServerId}
              placeholder="4021"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              editable={canSubmit}
              style={[styles.input, errors.mlbbServerId && styles.inputError]}
            />
            {fieldError('mlbbServerId')}
          </View>
        </View>

        <View>
          <Text style={styles.label}>{tx({ ar: 'إجمالي المباريات (Total Matches)', en: 'Total Matches' })}</Text>
          <TextInput
            value={totalMatches}
            onChangeText={setTotalMatches}
            placeholder="2450"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            editable={canSubmit}
            style={[styles.input, errors.totalMatches && styles.inputError]}
          />
          {fieldError('totalMatches')}
        </View>

        <View style={styles.sectionGap}>
          <Text style={styles.label}>
            {tx({ ar: 'الرولات اللي بتلعبها', en: 'Preferred roles' })} ({selectedRoles.length}/{VERIFICATION_LIMITS.maxRoles})
          </Text>
          <View style={styles.chipsWrap}>
            {ROLES.map((r) => {
              const active = selectedRoles.includes(r.id);
              return (
                <Pressable
                  key={r.id}
                  onPress={() => toggleRole(r.id)}
                  disabled={!canSubmit}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active, disabled: !canSubmit }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  {active ? <CheckCircle2 size={14} color={colors.goldHighlight} /> : null}
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{isAr ? r.ar : r.en}</Text>
                </Pressable>
              );
            })}
          </View>
          {fieldError('roles')}
        </View>

        <View style={styles.sectionGap}>
          <Text style={styles.label}>
            {tx({ ar: 'أبطالك الأساسيين', en: 'Main heroes' })} ({heroIds.length}/{VERIFICATION_LIMITS.maxHeroes})
          </Text>
          <View style={styles.chipsWrap}>
            {heroList.map((hero) => (
              <View key={hero.id} style={styles.heroChip}>
                <HeroAvatar hero={hero} size={26} glow={false} />
                <Text style={styles.chipTextActive}>{isAr ? hero.name.ar : hero.name.en}</Text>
                {canSubmit ? (
                  <Pressable
                    onPress={() => setHeroIds((ids) => ids.filter((id) => id !== hero.id))}
                    accessibilityRole="button"
                    accessibilityLabel={tx({ ar: 'شيل', en: 'Remove' })}
                    hitSlop={8}
                  >
                    <X size={14} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
              </View>
            ))}
            {canSubmit && heroIds.length < VERIFICATION_LIMITS.maxHeroes ? (
              <Pressable onPress={() => setPickerOpen(true)} accessibilityRole="button" style={styles.chip}>
                <Plus size={14} color={colors.goldHighlight} />
                <Text style={styles.chipText}>{tx({ ar: 'ضيف بطل', en: 'Add hero' })}</Text>
              </Pressable>
            ) : null}
          </View>
          {fieldError('heroIds')}
        </View>

        <View>
          <View style={styles.labelRow}>
            <Camera size={15} color={colors.goldHighlight} />
            <Text style={styles.label}>{tx({ ar: 'سكرين شوت البروفايل', en: 'Profile screenshot' })}</Text>
          </View>
          {screenshot ? (
            <View style={styles.previewWrap}>
              <Image source={{ uri: screenshot.uri }} style={styles.preview} contentFit="contain" accessibilityLabel={tx({ ar: 'السكرين شوت المختار', en: 'Selected screenshot' })} />
              <Pressable onPress={() => void pickScreenshot()} style={styles.changeShot} accessibilityRole="button">
                <Text style={styles.chipTextActive}>{tx({ ar: 'غيّر الصورة', en: 'Change image' })}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => void pickScreenshot()}
              disabled={!canSubmit}
              accessibilityRole="button"
              style={[styles.pickBox, errors.screenshot && styles.inputError, !canSubmit && styles.disabled]}
            >
              <ImagePlus size={26} color={colors.goldHighlight} />
              <Text style={styles.chipTextActive}>{tx({ ar: 'اختار السكرين شوت من الصور', en: 'Choose screenshot from gallery' })}</Text>
              <Text style={styles.hint}>JPG · PNG · WebP — {tx({ ar: 'لحد 5 ميجا', en: 'up to 5 MB' })}</Text>
            </Pressable>
          )}
          {fieldError('screenshot')}
          <Text style={styles.hint}>
            {tx({
              ar: 'لازم يبان في الصورة الـ ID والسيرفر وعدد الأجيام الكلي والرولات والأبطال الأساسيين. الصورة بتتحفظ بشكل خاص ومحدش يشوفها غير فريق المراجعة.',
              en: 'Your Player ID, Server, Total Matches, Roles and Main Heroes must be visible. The image is stored privately and only the review team can see it.',
            })}
          </Text>
        </View>

        {canSubmit ? (
          <GradientButton
            label={
              submitting
                ? tx({ ar: 'جاري الرفع والإرسال...', en: 'Uploading & submitting...' })
                : status === 'expired' || status === 'approved'
                  ? tx({ ar: 'تجديد التوثيق للموسم الجديد', en: 'Renew verification for the new season' })
                  : tx({ ar: 'إرسال طلب التوثيق', en: 'Submit verification' })
            }
            onPress={() => void handleSubmit()}
            disabled={submitting}
          />
        ) : (
          <Text style={styles.lockedNote}>
            {status === 'pending'
              ? tx({ ar: 'طلبك بيتراجع دلوقتي — هتقدر تعدّل لو اترفض.', en: 'Your request is being reviewed — you can edit if it is rejected.' })
              : tx({ ar: 'توثيقك ساري. التجديد بيتفتح في آخر 10 أيام من الموسم.', en: 'You are verified. Renewal opens in the last 10 days of the season.' })}
          </Text>
        )}
      </GradientCard>

      <View style={styles.noteRow}>
        <ShieldAlert size={15} color={colors.textSecondary} />
        <Text style={styles.noteText}>
          {tx({
            ar: 'MOBA PRO لا يطلب كلمة سر حسابك أبداً. التوثيق يتم فقط بصورة البروفايل.',
            en: 'MOBA PRO never asks for your game password. Verification uses your profile screenshot only.',
          })}
        </Text>
      </View>

      <Pressable onPress={() => router.back()} style={styles.backLink}>
        <Text style={styles.muted}>{tx({ ar: 'رجوع للملف الشخصي', en: 'Back to profile' })}</Text>
      </Pressable>

      <HeroPickerSheet
        visible={pickerOpen}
        title={tx({ ar: 'اختار بطل أساسي', en: 'Pick a main hero' })}
        disabledIds={new Set(heroIds)}
        onClose={() => setPickerOpen(false)}
        onSelect={(hero) => setHeroIds((ids) => [...new Set([...ids, hero.id])].slice(0, VERIFICATION_LIMITS.maxHeroes))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  statusCard: { padding: spacing.lg },
  statusHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  statusTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, marginBottom: 4, textAlign: 'left' },
  reason: { color: colors.danger, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, marginBottom: 4, textAlign: 'left' },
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
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: 4, textAlign: 'left' },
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
  chipActive: { borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingStart: 4,
    paddingEnd: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: colors.goldHighlight,
  },
  pickBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  disabled: { opacity: 0.5 },
  previewWrap: { gap: spacing.xs },
  preview: { width: '100%', height: 200, borderRadius: radius.md, backgroundColor: colors.background },
  changeShot: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.chip },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: 6, textAlign: 'left' },
  lockedNote: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  noteText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  backLink: { alignItems: 'center', paddingVertical: spacing.sm },
});
