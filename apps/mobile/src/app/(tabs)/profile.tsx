import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import {
  Award,
  BadgeCheck,
  BellRing,
  CalendarClock,
  Gem,
  Hammer,
  IdCard,
  LockKeyhole,
  LogOut,
  MapPin,
  Pencil,
  ShieldCheck,
  ShieldQuestion,
  Store,
  Trophy,
  Settings,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { competeArt, kineticArt } from '@/assets/uiArt';
import { PlayerCard } from '@/components/cosmetics/PlayerCard';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Screen } from '@/components/layout/Screen';
import { OfflineDataCard } from '@/components/OfflineDataCard';
import { HeroAvatar, RoleBadge } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { useHeroesByIds } from '@/db';
import { COUNTRY_NAMES, isCountryCode } from '@/domain/account/validation';
import { levelFromXp } from '@/domain/cosmetics/catalog';
import { useAvatar, useMyProfile, useSignOut } from '@/features/account/hooks';
import { XpProgressCard, StatGem } from '@/features/progression/ProfileStats';
import { AvatarFailure, avatarUrlFor } from '@/services/account/avatarService';
import { initialsOf } from '@/domain/account/avatar';
import { useMyBuilds } from '@/features/builds/hooks';
import { useLoadout, useOwnedCosmetics, useWallet } from '@/features/cosmetics/hooks';
import { ProfileLinkCard } from '@/features/cosmetics/ProfileLinkCard';
import { SuspensionBanner } from '@/features/account/SuspensionBanner';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { useDailyCheckIn, useMyPlayerCard } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { confirmAction } from '@/lib/confirm';
import { getAuthService } from '@/services/auth/authService';
import { fetchPlayerVerification, type VerificationSummary } from '@/services/verification/verificationService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const { userId } = useAuthSession();
  const { loadout, isPending } = useLoadout();
  const wallet = useWallet();
  const owned = useOwnedCosmetics();
  const xp = wallet.data?.xpBalance ?? null;
  useDailyCheckIn();
  const myCard = useMyPlayerCard();
  const card = myCard.card.data;
  const signedIn = Boolean(userId);
  const profile = useMyProfile();
  const myBuilds = useMyBuilds();
  const signOut = useSignOut();
  const authAvailable = getAuthService().available;
  const displayName = profile.data?.displayName ?? t('profile.player');
  const initials = initialsOf(displayName);
  const [verification, setVerification] = useState<VerificationSummary | null>(null);

  useEffect(() => {
    void fetchPlayerVerification(userId).then(setVerification);
  }, [userId]);

  const avatar = useAvatar();
  const avatarError = (e: unknown) => {
    const code = e instanceof AvatarFailure ? e.code : 'upload_failed';
    const msg: Record<string, [string, string]> = {
      permission: ['اسمح للتطبيق يفتح الصور عشان تختار صورتك.', 'Allow photo access to choose your picture.'],
      too_large: ['الصورة كبيرة. اختار صورة أصغر من 2 ميجا.', 'That photo is too large (max 2 MB).'],
      offline: ['مفيش اتصال. جرّب تاني.', 'You are offline. Try again.'],
      upload_failed: ['معرفناش نرفع الصورة. جرّب تاني.', 'Could not upload the photo. Try again.'],
    };
    const [ar, en] = msg[code] ?? msg.upload_failed!;
    Alert.alert(isAr ? 'صورة البروفايل' : 'Profile photo', isAr ? ar : en);
  };
  const onAvatarPress = () => {
    const current = profile.data?.avatarPath ?? null;
    const pick = () => avatar.change.mutate(current, { onError: avatarError });
    if (!current) {
      pick();
      return;
    }
    Alert.alert(isAr ? 'صورة البروفايل' : 'Profile photo', undefined, [
      { text: isAr ? 'اختار صورة جديدة' : 'Choose a new photo', onPress: pick },
      { text: isAr ? 'شيل الصورة' : 'Remove photo', style: 'destructive', onPress: () => avatar.remove.mutate(current, { onError: avatarError }) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const onSignOut = async () => {
    const ok = await confirmAction(t('account.signOutConfirm'), { confirm: t('account.signOut'), cancel: t('common.cancel') });
    if (ok) signOut.mutate();
  };

  const verifyStatus = verification?.effectiveStatus ?? 'unverified';
  const verifyValue =
    verifyStatus === 'approved'
      ? isAr
        ? `${verification?.daysRemaining ?? 90} يوم`
        : `${verification?.daysRemaining ?? 90}d`
      : verifyStatus === 'pending'
        ? isAr
          ? 'قيد المراجعة'
          : 'Pending'
        : verifyStatus === 'expired'
          ? isAr
            ? 'جدد الآن'
            : 'Expired'
          : isAr
            ? 'غير موثق'
            : 'Unverified';

  return (
    <Screen
      title={t('profile.title')}
      headerAccessory={
        <Pressable
          onPress={() => router.push('/settings' as Href)}
          accessibilityRole="button"
          accessibilityLabel={isAr ? 'الإعدادات' : 'Settings'}
          hitSlop={6}
          style={({ pressed }) => [styles.gear, pressed && styles.pressed]}
        >
          <Image source={kineticArt.settings} style={styles.gearArt} contentFit="contain" />
        </Pressable>
      }
    >
      {isPending ? (
        <SkeletonBlock height={170} rounded={radius.xl} />
      ) : (
        <PlayerCard
          displayName={signedIn ? displayName : t('profile.guest')}
          subtitle={signedIn ? undefined : t('profile.guestBody')}
          initials={signedIn ? initials : undefined}
          loadout={loadout}
          avatarUri={signedIn ? avatarUrlFor(profile.data?.avatarPath) : null}
          onAvatarPress={signedIn && profile.data ? onAvatarPress : undefined}
          avatarBusy={avatar.change.isPending || avatar.remove.isPending}
          avatarA11yLabel={isAr ? 'تغيير صورة البروفايل' : 'Change profile photo'}
        />
      )}

      {signedIn ? (
        <>
          <SuspensionBanner />
          <XpProgressCard xp={xp} isAr={isAr} />
          <View style={styles.gems}>
            <StatGem kind="level" value={String(levelFromXp(xp ?? 0).level)} label={t('profile.kpiLevel')} />
            <StatGem kind="xp" value={(xp ?? 0).toLocaleString('en-US')} label={t('profile.kpiXp')} />
            <StatGem kind="id" value={myCard.playerNumber ? formatPlayerNumber(myCard.playerNumber) : '—'} label={isAr ? 'رقم اللاعب' : 'Player ID'} />
          </View>
          <View style={styles.grid}>
            <Pressable
              onPress={() => router.push('/account/verify')}
              accessibilityRole="button"
              accessibilityLabel={`${verifyValue}, ${isAr ? 'توثيق حساب MLBB' : 'MLBB verification'}`}
              style={({ pressed }) => [styles.kpi, pressed && styles.pressed]}
            >
              <ArtStat
                art={kineticArt.verified}
                value={verifyValue}
                label={isAr ? 'توثيق الموسم' : 'Season verify'}
                accent={verifyStatus === 'approved' ? colors.success : colors.gold}
              />
            </Pressable>
            <View style={styles.kpi}>
              <ArtStat art={kineticArt.streak} value={String(card?.currentStreak ?? 0)} label={isAr ? 'أيام ورا بعض' : 'Day streak'} accent={colors.goldHighlight} />
            </View>
          </View>
          {profile.data ? <AccountCard /> : null}
        </>
      ) : (
        <GradientCard variant="highlight" contentStyle={styles.guestCard}>
          <View style={styles.guest}>
            <View style={styles.guestIcon}>
              <UserRound size={22} color={colors.goldHighlight} />
            </View>
            <Text style={styles.guestText}>{authAvailable ? t('profile.guestCta') : t('account.unavailable')}</Text>
          </View>
          {authAvailable ? (
            <View style={styles.authRow}>
              <GradientButton label={t('account.createAccount')} onPress={() => router.push('/auth/register')} style={styles.flex} />
              <GradientButton label={t('account.login')} variant="ghost" onPress={() => router.push('/auth/login')} style={styles.flex} />
            </View>
          ) : null}
        </GradientCard>
      )}

      {/* Four shortcuts only; settings live behind the gear, the leaderboard lives in Compete. */}
      <View style={styles.shortcuts}>
        <Shortcut
          art={kineticArt.builds}
          color={colors.primaryHover}
          title={isAr ? 'بيلداتي' : 'My builds'}
          subtitle={t('account.savedBuildsDesc', { count: myBuilds.data?.length ?? 0 })}
          onPress={() => router.push({ pathname: '/builds', params: { tab: 'mine' } })}
        />
        <Shortcut
          art={kineticArt.playerCard}
          color={colors.goldHighlight}
          title={isAr ? 'كارت اللاعب بتاعي' : 'My player card'}
          subtitle={myCard.playerNumber ? formatPlayerNumber(myCard.playerNumber) : isAr ? 'سجّل الأول' : 'Sign in first'}
          onPress={() => router.push((myCard.playerNumber ? `/player/${myCard.playerNumber}` : '/auth/login') as Href)}
        />
        <Shortcut
          art={competeArt.trophyArena}
          color={colors.success}
          title={isAr ? 'الإنجازات' : 'Achievements'}
          subtitle={isAr ? 'بتدي كوينز و XP' : 'Pay Coins and XP'}
          onPress={() => router.push('/achievements' as Href)}
        />
        <View style={styles.storeTile}>
          <View style={styles.storeHead}>
            <Text style={styles.label}>{isAr ? 'المتجر' : 'Store'}</Text>
          </View>
          <Pressable onPress={() => router.push('/cosmetics')} accessibilityRole="link" style={({ pressed }) => [styles.storeBtn, pressed && styles.pressed]}>
            <Image source={kineticArt.styleShop} style={styles.storeArt} contentFit="contain" />
            <Text style={styles.storeBtnText}>{t('profile.shop')}</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/stores')} accessibilityRole="link" style={({ pressed }) => [styles.storeBtn, pressed && styles.pressed]}>
            <Image source={kineticArt.partners} style={styles.storeArt} contentFit="contain" />
            <Text style={styles.storeBtnText}>{t('profile.stores')}</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

function Shortcut({ art, color, title, subtitle, onPress }: { art: number; color: string; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={title} style={({ pressed }) => [styles.shortcut, { borderColor: `${color}55` }, pressed && styles.pressed]}>
      <Image source={art} style={styles.shortcutArt} contentFit="contain" />
      <Text style={styles.label} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.muted} numberOfLines={1}>
        {subtitle}
      </Text>
    </Pressable>
  );
}

/** Stat tile with 3D art instead of a flat icon. */
function ArtStat({ art, value, label, accent }: { art: number; value: string; label: string; accent: string }) {
  return (
    <View style={[styles.artStat, { borderColor: `${accent}55` }]} accessible accessibilityLabel={`${value} ${label}`}>
      <Image source={art} style={styles.artStatImg} contentFit="contain" />
      <View style={styles.flex}>
        <Text numeric style={[styles.artStatValue, { color: accent }]} numberOfLines={1}>
          {value}
        </Text>
        <Text style={styles.muted} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

/** Signed-in account summary: country, self-reported MLBB IDs, favourites, edit. */
function AccountCard() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const l = useLocalized();
  const profile = useMyProfile();
  const p = profile.data;
  const favorites = useHeroesByIds(p?.favoriteHeroIds ?? []);
  if (!p) return null;
  const country = isCountryCode(p.countryCode) ? COUNTRY_NAMES[p.countryCode] : null;
  const since = new Date(p.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-GB', { year: 'numeric', month: 'long' });
  return (
    <GradientCard contentStyle={styles.card}>
      <View style={styles.between}>
        <View style={styles.inline}>
          <MapPin size={14} color={colors.textSecondary} />
          <Text style={styles.muted}>{country ? `${country.flag} ${country[locale]}` : p.countryCode}</Text>
        </View>
        <Pressable onPress={() => router.push('/account/edit')} accessibilityRole="button" accessibilityLabel={t('account.editTitle')} style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
          <Pencil size={14} color={colors.text} />
          <Text style={styles.editText}>{t('account.editTitle')}</Text>
        </Pressable>
      </View>
      <Text style={styles.muted}>{t('account.memberSince', { date: since })}</Text>
      {p.gameAccount ? (
        <View style={styles.idRow}>
          <Text numeric style={styles.ids}>
            {p.gameAccount.mlbbUserId} ({p.gameAccount.serverId})
          </Text>
          <View style={[styles.idBadge, p.gameAccount.isVerified ? styles.idVerified : styles.idSelf]}>
            {p.gameAccount.isVerified ? <BadgeCheck size={12} color={colors.success} /> : <ShieldQuestion size={12} color={colors.goldHighlight} />}
            <Text style={[styles.idBadgeText, { color: p.gameAccount.isVerified ? colors.success : colors.goldHighlight }]}>
              {p.gameAccount.isVerified ? t('account.verified') : t('account.selfReported')}
            </Text>
          </View>
        </View>
      ) : null}
      {p.favoriteRoles.length > 0 ? (
        <View style={styles.inline}>
          {p.favoriteRoles.map((r) => (
            <RoleBadge key={r} role={r} />
          ))}
        </View>
      ) : null}
      {(favorites.data ?? []).length > 0 ? (
        <View style={styles.inline}>
          {(favorites.data ?? []).map((hero) => (
            <Pressable key={hero.id} onPress={() => router.push({ pathname: '/hero/[id]', params: { id: hero.id } })} accessibilityRole="link" accessibilityLabel={l(hero.name)}>
              <HeroAvatar hero={hero} size={40} glow={false} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  guestCard: { padding: spacing.lg, gap: spacing.md },
  authRow: { flexDirection: 'row', gap: spacing.sm },
  rowCard: { padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.glowBorder },
  editText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  ids: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  idBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  idVerified: { borderColor: 'rgba(16,185,129,0.5)', backgroundColor: 'rgba(16,185,129,0.1)' },
  idSelf: { borderColor: 'rgba(245,158,11,0.5)', backgroundColor: 'rgba(245,158,11,0.1)' },
  idBadgeText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(239,68,68,0.45)' },
  signOutText: { color: colors.danger, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  card: { padding: spacing.lg, gap: spacing.md },
  xpCard: { padding: spacing.md, flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gems: { flexDirection: 'row', gap: spacing.sm },
  kpi: { flexBasis: '48%', flexGrow: 1 },
  guest: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  guestIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.5)',
  },
  guestText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  links: { gap: spacing.sm },
  gearArt: { width: 30, height: 30 },
  shortcutArt: { width: 44, height: 44 },
  storeArt: { width: 22, height: 22 },
  artStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    minHeight: 64,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  artStatImg: { width: 38, height: 38 },
  artStatValue: { fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  gear: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  shortcut: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 120,
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  storeTile: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 120,
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    backgroundColor: colors.surface,
  },
  storeHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  storeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
  },
  storeBtnText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'left',
  },
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
});
