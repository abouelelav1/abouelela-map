import { HERO_ROLES, type HeroRole } from '@abouelela/shared';
import { router, type Href } from 'expo-router';
import { Camera, ChevronLeft, ChevronRight, Gamepad2, Globe, Info, LockKeyhole, Plus, ShieldQuestion, Sparkles, Swords, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { showDialog } from '@/lib/dialog';
import { HeroPickerSheet } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, FormField, HeroAvatar, HexIcon, SkeletonList } from '@/components/ui';
import { MarkIcon } from '@/components/ui/AccountMark';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { useHeroesByIds } from '@/db';
import {
  COUNTRIES,
  COUNTRY_NAMES,
  IGN_MAX,
  MAX_FAVORITE_HEROES,
  MAX_FAVORITE_ROLES,
  NAME_MAX,
  hasErrors,
  toAsciiDigits,
  validateProfile,
  type FormErrors,
  type ProfileForm,
} from '@/domain/account/validation';
import { useAvatar, useMyProfile, useUpdateProfile } from '@/features/account/hooks';
import { initialsOf } from '@/domain/account/avatar';
import { AvatarFailure, avatarUrlFor } from '@/services/account/avatarService';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

/** Edit display name, country, favourites and the optional self-reported MLBB account. */
export default function EditProfileScreen() {
  const { t } = useTranslation();
  const { userId, ready } = useAuthSession();
  const profile = useMyProfile();
  const [form, setForm] = useState<ProfileForm | null>(null);

  useEffect(() => {
    if (!profile.data || form) return;
    const p = profile.data;
    setForm({
      displayName: p.displayName,
      countryCode: p.countryCode,
      favoriteRoles: p.favoriteRoles,
      favoriteHeroIds: p.favoriteHeroIds,
      mlbbUserId: p.gameAccount?.mlbbUserId ?? '',
      serverId: p.gameAccount?.serverId ?? '',
      inGameName: p.gameAccount?.inGameName ?? '',
    });
  }, [profile.data, form]);

  let body: ReactNode;
  if (ready && !userId) {
    body = <EmptyState icon="person-outline" title={t('account.errors.unavailable')} message={t('account.guestNote')} />;
  } else if (profile.isError) {
    body = <ErrorState onRetry={() => void profile.refetch()} />;
  } else if (profile.isSuccess && !profile.data) {
    body = <ErrorState message={t('account.profileMissing')} onRetry={() => void profile.refetch()} />;
  } else if (!form) {
    body = <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />;
  } else {
    body = <Editor form={form} setForm={setForm} verified={profile.data?.gameAccount?.isVerified ?? false} originalIds={profile.data?.gameAccount ?? null} />;
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <BackHeader title={t('account.editTitle')} />
            {body}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function Editor({
  form,
  setForm,
  verified,
  originalIds,
}: {
  form: ProfileForm;
  setForm: (f: ProfileForm) => void;
  verified: boolean;
  originalIds: { mlbbUserId: string; serverId: string } | null;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const l = useLocalized();
  const update = useUpdateProfile();
  const heroes = useHeroesByIds(form.favoriteHeroIds);
  const [errors, setErrors] = useState<FormErrors<ProfileForm>>({});
  const [picker, setPicker] = useState(false);

  const patch = (p: Partial<ProfileForm>) => {
    setForm({ ...form, ...p });
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(p)) delete next[k as keyof ProfileForm];
      return next;
    });
  };
  const err = (key: keyof ProfileForm) => (errors[key] ? t(`account.errors.${errors[key]}`) : null);

  const idsChanged =
    originalIds !== null && (toAsciiDigits(form.mlbbUserId) !== originalIds.mlbbUserId || toAsciiDigits(form.serverId) !== originalIds.serverId);
  const showVerified = verified && !idsChanged;

  const toggleRole = (role: HeroRole) => {
    const has = form.favoriteRoles.includes(role);
    if (!has && form.favoriteRoles.length >= MAX_FAVORITE_ROLES) return;
    patch({ favoriteRoles: has ? form.favoriteRoles.filter((r) => r !== role) : [...form.favoriteRoles, role] });
  };

  const save = async () => {
    const next = validateProfile(form);
    setErrors(next);
    if (hasErrors(next)) return;
    const hasIds = Boolean(toAsciiDigits(form.mlbbUserId) || toAsciiDigits(form.serverId));
    await update.mutateAsync({
      displayName: form.displayName,
      countryCode: form.countryCode,
      favoriteRoles: form.favoriteRoles,
      favoriteHeroIds: form.favoriteHeroIds,
      preferredLocale: locale,
      gameAccount: hasIds ? { mlbbUserId: form.mlbbUserId, serverId: form.serverId, inGameName: form.inGameName } : null,
    });
    router.back();
  };

  const isAr = locale === 'ar';
  const profile = useMyProfile();
  const avatar = useAvatar();
  const avatarPath = profile.data?.avatarPath ?? null;
  const avatarUri = avatarUrlFor(avatarPath);
  const changePhoto = () =>
    avatar.change.mutate(avatarPath, {
      onError: (e) =>
        showDialog(
          isAr ? 'صورة البروفايل' : 'Profile photo',
          e instanceof AvatarFailure && e.code === 'too_large'
            ? isAr ? 'الصورة كبيرة. اختار صورة أصغر من 2 ميجا.' : 'That photo is too large (max 2 MB).'
            : e instanceof AvatarFailure && e.code === 'permission'
              ? isAr ? 'اسمح للتطبيق يفتح الصور.' : 'Allow photo access.'
              : isAr ? 'معرفناش نرفع الصورة. جرّب تاني.' : 'Could not upload the photo.',
        ),
    });

  return (
    <>
      {/* Identity: photo + name */}
      <GradientCard variant="highlight" contentStyle={styles.identity}>
        <Pressable onPress={changePhoto} disabled={avatar.change.isPending} accessibilityRole="button" accessibilityLabel={isAr ? 'تغيير الصورة' : 'Change photo'} style={styles.avatarBox}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" transition={200} />
          ) : (
            <Text numeric style={styles.avatarInitials}>{initialsOf(form.displayName || '?')}</Text>
          )}
          <View style={styles.avatarCam}>
            <Camera size={13} color={colors.background} />
          </View>
        </Pressable>
        <View style={styles.flex1}>
          <FormField label={t('account.displayName')} value={form.displayName} onChangeText={(v) => patch({ displayName: v })} error={err('displayName')} hint={t('account.displayNameHint')} maxLength={NAME_MAX + 8} />
        </View>
      </GradientCard>

      <Section icon={Globe} title={t('account.country')} subtitle={isAr ? 'بتظهر جنب اسمك وفي الترتيب' : 'Shown next to your name and on rankings'}>
        <View style={styles.chips}>
          {COUNTRIES.map((code) => (
            <Chip key={code} label={`${COUNTRY_NAMES[code].flag} ${COUNTRY_NAMES[code][locale]}`} selected={form.countryCode === code} onPress={() => patch({ countryCode: code })} />
          ))}
        </View>
        {err('countryCode') ? <Text style={styles.error}>{err('countryCode')}</Text> : null}
      </Section>

      <Section icon={Swords} title={isAr ? 'أسلوب لعبك' : 'Your playstyle'} subtitle={isAr ? `اختار لحد ${MAX_FAVORITE_ROLES} أدوار و ${MAX_FAVORITE_HEROES} أبطال` : `Up to ${MAX_FAVORITE_ROLES} roles and ${MAX_FAVORITE_HEROES} heroes`}>
        <Text style={styles.subLabel}>{t('account.favoriteRoles')}</Text>
        <View style={styles.chips}>
          {HERO_ROLES.map((role) => (
            <Chip key={role} label={t(`roles.${role}`)} selected={form.favoriteRoles.includes(role)} color={roleColors[role]} onPress={() => toggleRole(role)} />
          ))}
        </View>
        <View style={styles.divider} />
        <Text style={styles.subLabel}>{t('account.favoriteHeroes')}</Text>
        <View style={styles.heroes}>
          {(heroes.data ?? []).map((hero) => (
            <Pressable
              key={hero.id}
              onPress={() => patch({ favoriteHeroIds: form.favoriteHeroIds.filter((id) => id !== hero.id) })}
              accessibilityRole="button"
              accessibilityLabel={`${t('builds.creator.remove')} ${l(hero.name)}`}
              style={styles.heroCell}
            >
              <HeroAvatar hero={hero} size={48} glow={false} />
              <View style={styles.heroRemove}>
                <X size={10} color={colors.text} />
              </View>
              <Text style={styles.heroName} numberOfLines={1}>
                {l(hero.name)}
              </Text>
            </Pressable>
          ))}
          {form.favoriteHeroIds.length < MAX_FAVORITE_HEROES ? (
            <Pressable onPress={() => setPicker(true)} accessibilityRole="button" accessibilityLabel={t('account.addFavorite')} style={({ pressed }) => [styles.addHero, pressed && styles.pressed]}>
              <Plus size={20} color={colors.primaryHover} />
            </Pressable>
          ) : null}
        </View>
      </Section>

      <Section icon={Gamepad2} title={t('account.mlbbSection')} accent="#67E8F9">
        <View style={[styles.status, showVerified ? styles.statusVerified : styles.statusSelf]}>
          {showVerified ? <MarkIcon mark="verified" size={18} /> : <ShieldQuestion size={16} color={colors.goldHighlight} />}
          <Text style={[styles.statusText, { color: showVerified ? colors.success : colors.goldHighlight }]}>{showVerified ? t('account.verified') : t('account.selfReported')}</Text>
        </View>
        <View style={styles.row}>
          <View style={styles.flex2}>
            <FormField label={t('account.mlbbId')} value={form.mlbbUserId} onChangeText={(v) => patch({ mlbbUserId: v })} error={err('mlbbUserId')} keyboardType="number-pad" inputMode="numeric" maxLength={14} ltr placeholder="123456789" />
          </View>
          <View style={styles.flex1}>
            <FormField label={t('account.serverId')} value={form.serverId} onChangeText={(v) => patch({ serverId: v })} error={err('serverId')} keyboardType="number-pad" inputMode="numeric" maxLength={8} ltr placeholder="2001" />
          </View>
        </View>
        <FormField label={t('account.inGameName')} value={form.inGameName} onChangeText={(v) => patch({ inGameName: v })} error={err('inGameName')} maxLength={IGN_MAX + 8} />
        <View style={styles.notice}>
          <Info size={14} color={colors.textSecondary} />
          <Text style={styles.noticeText}>{t('account.mlbbNotice')}</Text>
        </View>
      </Section>

      <View style={styles.links}>
        <LinkRow icon={Sparkles} title={isAr ? 'تفاصيل البروفايل' : 'Profile details'} subtitle={isAr ? 'النبذة، الرانك، اللغات، وقت اللعب، والإنجازات' : 'Bio, rank, languages, play times, achievements'} href="/account/profile-details" isAr={isAr} />
        <LinkRow icon={LockKeyhole} title={isAr ? 'الخصوصية' : 'Privacy'} subtitle={isAr ? 'مين يشوف بروفايلك ونشاطك' : 'Who sees your profile and activity'} href="/account/privacy" isAr={isAr} accent="#C084FC" />
      </View>

      {update.isError ? <Text style={styles.error}>{t('account.errors.unknown')}</Text> : null}
      <GradientButton label={update.isPending ? t('common.loading') : t('account.save')} onPress={() => void save()} disabled={update.isPending} />

      <HeroPickerSheet
        visible={picker}
        title={t('account.addFavorite')}
        disabledIds={new Set(form.favoriteHeroIds)}
        onClose={() => setPicker(false)}
        onSelect={(hero) => patch({ favoriteHeroIds: [...form.favoriteHeroIds, hero.id].slice(0, MAX_FAVORITE_HEROES) })}
      />
    </>
  );
}

function Section({ icon, title, subtitle, accent, children }: { icon: LucideIcon; title: string; subtitle?: string; accent?: string; children: ReactNode }) {
  return (
    <GradientCard contentStyle={styles.card}>
      <View style={styles.sectionHead}>
        <HexIcon icon={icon} accent={accent} />
        <View style={styles.flex1}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
        </View>
      </View>
      {children}
    </GradientCard>
  );
}

function LinkRow({ icon, title, subtitle, href, isAr, accent }: { icon: LucideIcon; title: string; subtitle: string; href: string; isAr: boolean; accent?: string }) {
  const Chevron = isAr ? ChevronLeft : ChevronRight;
  return (
    <Pressable onPress={() => router.push(href as Href)} accessibilityRole="link" style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
      <HexIcon icon={icon} size={34} accent={accent} />
      <View style={styles.flex1}>
        <Text style={styles.linkTitle}>{title}</Text>
        <Text style={styles.sectionSub} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Chevron size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

function Chip({ label, selected, onPress, color = colors.primaryHover }: { label: string; selected: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, selected && { borderColor: color, backgroundColor: `${color}33` }, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, selected && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  detailsLink: { padding: spacing.md, gap: 2, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  detailsLinkTitle: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  detailsLinkSub: { color: colors.textSecondary, fontSize: fontSize.xs },
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl * 2 },
  card: { padding: spacing.lg, gap: spacing.md },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  sectionSub: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  subLabel: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  divider: { height: 1, backgroundColor: colors.border },
  identity: { padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatarBox: { width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderColor: colors.goldHighlight, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 72, height: 72, borderRadius: 36 },
  avatarInitials: { color: colors.text, fontSize: 26, fontWeight: fontWeight.bold },
  avatarCam: { position: 'absolute', bottom: -2, end: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.goldHighlight, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  links: { gap: spacing.sm },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  linkTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold, textAlign: 'left' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.chip, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  chipText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  pressed: { opacity: 0.8 },
  heroes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  heroCell: { alignItems: 'center', width: 58, gap: 2 },
  heroRemove: { position: 'absolute', top: -2, end: 2, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  heroName: { color: colors.text, fontSize: fontSize.xs, textAlign: 'center' },
  addHero: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primaryHover, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  statusVerified: { borderColor: 'rgba(16,185,129,0.5)', backgroundColor: 'rgba(16,185,129,0.1)' },
  statusSelf: { borderColor: 'rgba(245,158,11,0.5)', backgroundColor: 'rgba(245,158,11,0.1)' },
  statusText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex2: { flex: 2 },
  flex1: { flex: 1 },
  notice: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start' },
  noticeText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  error: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left' },
});
