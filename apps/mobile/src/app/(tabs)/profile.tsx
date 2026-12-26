import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { BadgeCheck, MapPin, Pencil, ShieldQuestion, UserRound } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { showDialog } from '@/lib/dialog';
import { kineticArt } from '@/assets/uiArt';
import { PlayerCard } from '@/components/cosmetics/PlayerCard';
import { Screen } from '@/components/layout/Screen';
import { ErrorState, HeroAvatar, RoleBadge } from '@/components/ui';
import { MarkIcon } from '@/components/ui/AccountMark';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import { ForgedIcon, type ForgedIconName } from '@/components/ui/ForgedIcon';
import { GradientCard } from '@/components/ui/GradientCard';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { useHeroesByIds } from '@/db';
import { COUNTRY_NAMES, isCountryCode } from '@/domain/account/validation';
import { cosmeticName, levelFromXp, warriorPower, warriorTier } from '@/domain/cosmetics/catalog';
import { evolutionStage } from '@/domain/cosmetics/evolution';
import { useAvatar, useMyProfile } from '@/features/account/hooks';
import { XpProgressCard, StatGem } from '@/features/progression/ProfileStats';
import { AvatarFailure } from '@/services/account/avatarService';
import { useMyBuilds } from '@/features/builds/hooks';
import { WarriorStudio } from '@/features/avatar/WarriorStudio';
import { usePlayerCosmetics } from '@/features/cosmetics/usePlayerCosmetics';
import { useOwnedCosmetics, useUnlockProgress, useWallet } from '@/features/cosmetics/hooks';
import { SuspensionBanner } from '@/features/account/SuspensionBanner';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { useDailyCheckIn, useMyPlayerCard } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { MyHeroLevels } from '@/features/coach/HeroLevels';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { getAuthService } from '@/services/auth/authService';
import { fetchPlayerVerification, type VerificationSummary } from '@/services/verification/verificationService';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const look = usePlayerCosmetics();
  const { loadout, isPending } = look;
  // Look only: the power and the title below stay the player's own.
  const stage = evolutionStage(look.mix?.look ?? null);
  const wallet = useWallet();
  const xp = wallet.data?.xpBalance ?? null;
  useDailyCheckIn();
  const myCard = useMyPlayerCard();
  const card = myCard.card.data;
  const signedIn = Boolean(userId);
  const profile = useMyProfile();
  const myBuilds = useMyBuilds();
  const authAvailable = getAuthService().available;
  const displayName = profile.data?.displayName ?? t('profile.player');
  const [verification, setVerification] = useState<VerificationSummary | null>(null);
  const [verificationFailed, setVerificationFailed] = useState(false);

  const loadVerification = useCallback(() => {
    void fetchPlayerVerification(userId).then(
      (summary) => {
        setVerification(summary);
        setVerificationFailed(false);
      },
      () => {
        setVerification(null);
        setVerificationFailed(true);
      },
    );
  }, [userId]);
  useEffect(loadVerification, [loadVerification]);

  // Unknown values are shown as unknown, never as "unverified" or zero XP.
  const walletFailed = wallet.isError && !wallet.data;
  const level = levelFromXp(xp ?? 0).level;
  const loadFailed = verificationFailed || walletFailed || (profile.isError && !profile.data) || myCard.failed;
  // A guest is shown only once it is certain that nobody is signed in. A paused (offline) load is not waited for.
  const loading = !ready || isPending || (signedIn && (profile.isLoading || wallet.isLoading));
  const retryLoad = () => {
    loadVerification();
    void wallet.refetch();
    void profile.refetch();
    if (myCard.failed) myCard.retry();
  };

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
    showDialog(isAr ? 'صورة البروفايل' : 'Profile photo', isAr ? ar : en);
  };
  const onAvatarPress = () => {
    const current = profile.data?.avatarPath ?? null;
    const pick = () => avatar.change.mutate(current, { onError: avatarError });
    if (!current) {
      pick();
      return;
    }
    showDialog(isAr ? 'صورة البروفايل' : 'Profile photo', undefined, [
      { text: isAr ? 'اختار صورة جديدة' : 'Choose a new photo', onPress: pick },
      { text: isAr ? 'شيل الصورة' : 'Remove photo', style: 'destructive', onPress: () => avatar.remove.mutate(current, { onError: avatarError }) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const verifyStatus = verification?.effectiveStatus ?? 'unverified';
  const verifyValue = verificationFailed
    ? '—'
    : verifyStatus === 'approved'
      ? isAr
        ? 'موثّق'
        : 'Verified'
      : verifyStatus === 'pending'
        ? isAr
          ? 'قيد المراجعة'
          : 'Pending'
        : verifyStatus === 'expired'
          ? isAr
            ? 'وثّق تاني'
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
      {loading ? <ProfileSkeleton label={t('common.loading')} /> : (
        <>
      <PlayerCard
          guest={!signedIn}
          playerNumber={signedIn ? myCard.playerNumber : null}
          displayName={signedIn ? displayName : t('profile.guest')}
          subtitle={signedIn ? (walletFailed ? undefined : t('cosmetics.level', { level })) : t('profile.guestBody')}
          loadout={look.card}
          previewLabel={stage ? t('cosmetics.evolution.stage', { n: stage.stage }) : null}
          avatarPath={signedIn ? profile.data?.avatarPath : null}
          onAvatarPress={signedIn && profile.data ? onAvatarPress : undefined}
          avatarBusy={avatar.change.isPending || avatar.remove.isPending}
          avatarA11yLabel={isAr ? 'تغيير صورة البروفايل' : 'Change profile photo'}
          tier={stage?.rarity ?? warriorTier(loadout)}
          power={walletFailed ? undefined : t('cosmetics.studio.power', { value: warriorPower(loadout, level).toLocaleString('en-US') })}
        />
      {signedIn ? <FactStrip title={loadout.title ? cosmeticName(loadout.title, locale) : t('cosmetics.studio.noTitle')} /> : null}
      {signedIn && verification && verifyStatus !== 'approved' && verifyStatus !== 'pending' ? (
        <TacticalFrame cut={12} hazard={false} accent={colors.goldHighlight} onPress={() => router.push('/account/verify')} accessibilityLabel={isAr ? 'وثّق حسابك مرة واحدة' : 'Verify your account once'} contentStyle={styles.verifyCard}>
          <BadgeCheck size={28} color={colors.goldHighlight} />
          <View style={styles.flex}>
            <Text style={styles.label}>{isAr ? 'وثّق حسابك مرة واحدة' : 'Verify your account once'}</Text>
            <Text style={styles.muted}>{verifyStatus === 'rejected' ? (isAr ? 'طلبك اترفض. شوف السبب وابعت تاني.' : 'Your request was rejected. See why and send it again.') : isAr ? '3 صور من اللعبة وتدخل البطولات والفرق.' : 'Three screenshots, then tournaments and teams open.'}</Text>
          </View>
        </TacticalFrame>
      ) : null}
      <WarriorStudio />

      {signedIn ? (
        <>
          <SuspensionBanner />
          {loadFailed ? <ErrorState onRetry={retryLoad} /> : null}
          {walletFailed ? null : <XpProgressCard xp={xp} isAr={isAr} />}
          <View style={styles.gems}>
            <StatGem kind="level" value={walletFailed ? '—' : String(levelFromXp(xp ?? 0).level)} label={t('profile.kpiLevel')} />
            <StatGem kind="xp" value={walletFailed ? '—' : (xp ?? 0).toLocaleString('en-US')} label={t('profile.kpiXp')} />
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
                label={isAr ? 'توثيق الحساب' : 'Verification'}
                accent={verifyStatus === 'approved' ? colors.success : colors.gold}
              />
            </Pressable>
            <View style={styles.kpi}>
              <ArtStat art={kineticArt.streak} value={myCard.failed ? '—' : String(card?.currentStreak ?? 0)} label={isAr ? 'أيام ورا بعض' : 'Day streak'} accent={colors.goldHighlight} />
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
      <MyHeroLevels />

      <View style={styles.shortcuts}>
        <Shortcut
          art={kineticArt.builds}
          color={tactical.goldEdge}
          title={isAr ? 'بيلداتي' : 'My builds'}
          subtitle={t('account.savedBuildsDesc', { count: myBuilds.data?.length ?? 0 })}
          onPress={() => router.push({ pathname: '/builds', params: { tab: 'mine' } })}
        />
        <Shortcut
          art={kineticArt.playerCard}
          color={colors.goldHighlight}
          title={isAr ? 'كارت اللاعب بتاعي' : 'My player card'}
          subtitle={myCard.playerNumber ? formatPlayerNumber(myCard.playerNumber) : signedIn ? '—' : isAr ? 'سجّل الأول' : 'Sign in first'}
          onPress={() => router.push((myCard.playerNumber ? `/player/${myCard.playerNumber}` : signedIn ? '/account/profile-details' : '/auth/login') as Href)}
        />
        <Shortcut
          art="achievements"
          color={colors.success}
          title={isAr ? 'الإنجازات' : 'Achievements'}
          subtitle={isAr ? 'بتدي كوينز و XP' : 'Pay Coins and XP'}
          onPress={() => router.push('/achievements' as Href)}
        />
        <TacticalFrame cut={12} hazard={false} style={styles.shortcut} contentStyle={styles.shortcutBody}>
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
        </TacticalFrame>
      </View>
        </>
      )}
    </Screen>
  );
}

/** The profile's shape while the session and the account load. */
function ProfileSkeleton({ label }: { label: string }) {
  return (
    <View style={styles.loading} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <SkeletonBlock height={190} rounded={radius.lg} />
      <SkeletonBlock height={58} rounded={radius.sm} />
      <SkeletonBlock height={390} rounded={radius.lg} />
      <View style={styles.loadingRow}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.flex}>
            <SkeletonBlock height={84} rounded={radius.md} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** Title, items owned and missions claimed: the player's own numbers, never MLBB stats. */
function FactStrip({ title }: { title: string }) {
  const { t } = useTranslation();
  const owned = useOwnedCosmetics();
  const progress = useUnlockProgress();
  const facts = [
    [t('cosmetics.studio.statTitle'), title],
    [t('cosmetics.studio.statPieces'), owned.data ? String(owned.data.length) : '—'],
    [t('cosmetics.studio.statMissions'), progress.data ? String(progress.data.missions) : '—'],
  ] as const;
  return (
    <ChamferBox cut={8} style={styles.facts}>
      {facts.map(([label, value]) => (
        <View key={label} style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
          <Text style={styles.factLabel}>{label}</Text>
          <Text style={styles.factValue} numberOfLines={1}>
            {value}
          </Text>
        </View>
      ))}
    </ChamferBox>
  );
}

function Shortcut({ art, color, title, subtitle, onPress }: { art: number | ForgedIconName; color: string; title: string; subtitle: string; onPress: () => void }) {
  return (
    <TacticalFrame cut={12} hazard={false} accent={color} onPress={onPress} accessibilityLabel={title} style={styles.shortcut} contentStyle={styles.shortcutBody}>
      {typeof art === 'string' ? <ForgedIcon name={art} size={44} /> : <Image source={art} style={styles.shortcutArt} contentFit="contain" />}
      <Text style={styles.label} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.muted} numberOfLines={1}>
        {subtitle}
      </Text>
    </TacticalFrame>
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
  const since = new Date(p.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { year: 'numeric', month: 'long' });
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
            {p.gameAccount.isVerified ? <MarkIcon mark="verified" size={14} /> : <ShieldQuestion size={12} color={colors.goldHighlight} />}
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
  loading: { gap: spacing.md },
  loadingRow: { flexDirection: 'row', gap: spacing.sm },
  verifyCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  flex: { flex: 1 },
  facts: { flexDirection: 'row', paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  fact: { flex: 1, alignItems: 'center' },
  factLabel: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
  factValue: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'center' },
  pressed: { opacity: 0.8 },
  guestCard: { padding: spacing.lg, gap: spacing.md },
  authRow: { flexDirection: 'row', gap: spacing.sm },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.glowBorder },
  editText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  ids: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  idBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  idVerified: { borderColor: 'rgba(16,185,129,0.5)', backgroundColor: 'rgba(16,185,129,0.1)' },
  idSelf: { borderColor: 'rgba(245,158,11,0.5)', backgroundColor: 'rgba(245,158,11,0.1)' },
  idBadgeText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  card: { padding: spacing.lg, gap: spacing.md },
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
  shortcut: { flexBasis: '48%', flexGrow: 1 },
  shortcutBody: { minHeight: 124, padding: spacing.md, gap: spacing.xs },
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
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
});
