import Constants from 'expo-constants';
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
  UserRound,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PlayerCard } from '@/components/cosmetics/PlayerCard';
import { XpBar } from '@/components/cosmetics/WalletPills';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Screen } from '@/components/layout/Screen';
import { OfflineDataCard } from '@/components/OfflineDataCard';
import { HeroAvatar, RoleBadge } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { useHeroesByIds } from '@/db';
import { COUNTRY_NAMES, isCountryCode } from '@/domain/account/validation';
import { levelFromXp } from '@/domain/cosmetics/catalog';
import { useMyProfile, useSignOut } from '@/features/account/hooks';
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
  const initials = displayName.trim().slice(0, 2).toUpperCase();
  const [verification, setVerification] = useState<VerificationSummary | null>(null);

  useEffect(() => {
    void fetchPlayerVerification(userId).then(setVerification);
  }, [userId]);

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
    <Screen title={t('profile.title')}>
      {isPending ? (
        <SkeletonBlock height={170} rounded={radius.xl} />
      ) : (
        <PlayerCard
          displayName={signedIn ? displayName : t('profile.guest')}
          subtitle={signedIn ? undefined : t('profile.guestBody')}
          initials={signedIn ? initials : undefined}
          loadout={loadout}
        />
      )}

      {signedIn ? (
        <>
          <SuspensionBanner />
          <GradientCard contentStyle={styles.xpCard}>
            <XpBar xp={xp} />
          </GradientCard>
          <View style={styles.grid}>
            <StatTile value={String(levelFromXp(xp ?? 0).level)} label={t('profile.kpiLevel')} icon="trophy" accent={colors.goldHighlight} style={styles.kpi} />
            <StatTile
              value={verifyValue}
              label={isAr ? 'توثيق الموسم (90 يوم)' : 'Season Verify (90d)'}
              icon="shield-checkmark"
              accent={verifyStatus === 'approved' ? colors.success : colors.gold}
              style={styles.kpi}
            />
            <StatTile value={(xp ?? 0).toLocaleString('en-US')} label={t('profile.kpiXp')} icon="flash" accent={colors.primaryHover} style={styles.kpi} />
            <StatTile value={String(owned.data?.length ?? 0)} label={t('profile.kpiOwned')} icon="sparkles" accent={colors.success} style={styles.kpi} />
            <StatTile
              value={myCard.playerNumber ? formatPlayerNumber(myCard.playerNumber) : '—'}
              label={isAr ? 'رقم اللاعب' : 'Player ID'}
              icon="id-card"
              accent={colors.primaryHover}
              style={styles.kpi}
            />
            <StatTile
              value={String(card?.currentStreak ?? 0)}
              label={isAr ? 'أيام ورا بعض' : 'Day streak'}
              icon="flame"
              accent={colors.goldHighlight}
              style={styles.kpi}
            />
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

      {/* Seasonal 90-Day Player Verification Card */}
      <Pressable onPress={() => router.push('/account/verify')} accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
        <GradientCard variant="highlight" contentStyle={styles.rowCard}>
          <View style={styles.rowIcon}>
            {verifyStatus === 'expired' ? (
              <CalendarClock size={18} color={colors.danger} />
            ) : (
              <ShieldCheck size={18} color={verifyStatus === 'approved' ? colors.success : colors.goldHighlight} />
            )}
          </View>
          <View style={styles.flex}>
            <Text style={styles.label}>
              {isAr ? 'توثيق حساب MLBB الموسمي (كل 90 يوم)' : 'Seasonal MLBB Verification (90 Days)'}
            </Text>
            <Text style={styles.muted}>
              {verifyStatus === 'approved'
                ? isAr
                  ? `موثّق — متبقي ${verification?.daysRemaining ?? 0} يوم على التجديد`
                  : `Verified — ${verification?.daysRemaining ?? 0} days until renewal`
                : isAr
                  ? 'أكد الـ ID والسيرفر وإجمالي الأجيام بسكرين شوت البروفايل'
                  : 'Verify Player ID, Server & Total Matches with a profile screenshot'}
            </Text>
          </View>
        </GradientCard>
      </Pressable>

      <Pressable onPress={() => router.push({ pathname: '/builds', params: { tab: 'mine' } })} accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
        <GradientCard contentStyle={styles.rowCard}>
          <View style={styles.rowIcon}>
            <Hammer size={18} color={colors.primaryHover} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.label}>{t('account.savedBuilds')}</Text>
            <Text style={styles.muted}>{t('account.savedBuildsDesc', { count: myBuilds.data?.length ?? 0 })}</Text>
          </View>
        </GradientCard>
      </Pressable>

      <View style={styles.links}>
        <ProfileLinkCard href="/cosmetics" title={t('profile.shop')} description={t('profile.shopDesc')} icon={Gem} stops={['#9333EA', '#4C1D95']} />
        <ProfileLinkCard href="/stores" title={t('profile.stores')} description={t('profile.storesDesc')} icon={Store} stops={['#FBBF24', '#B45309']} />
        {signedIn ? (
          <ProfileLinkCard
            href={'/account/profile-details' as Href}
            title={isAr ? 'تفاصيل البروفايل' : 'Profile details'}
            description={isAr ? 'النبذة، والرانك، واللغات، ووقت اللعب، والإنجازات اللي تعرضها.' : 'Bio, rank, languages, play times and showcased achievements.'}
            icon={UserRound}
            stops={['#F59E0B', '#78350F']}
          />
        ) : null}
        {signedIn ? (
          <ProfileLinkCard
            href={'/account/privacy' as Href}
            title={isAr ? 'الحساب والخصوصية' : 'Account & privacy'}
            description={isAr ? 'مين يشوف الكارت، الإيميل والباسورد، ومسح الحساب.' : 'Card visibility, e-mail, password and account deletion.'}
            icon={LockKeyhole}
            stops={['#334155', '#0F172A']}
          />
        ) : null}
        {signedIn ? (
          <ProfileLinkCard
            href={'/account/notifications' as Href}
            title={isAr ? 'إعدادات الإشعارات' : 'Notification settings'}
            description={isAr ? 'اختار إيه يرن على موبايلك وساعات الهدوء.' : 'Choose what rings your phone and quiet hours.'}
            icon={BellRing}
            stops={['#7C3AED', '#1E1B4B']}
          />
        ) : null}
        {myCard.playerNumber ? (
          <ProfileLinkCard
            href={`/player/${myCard.playerNumber}` as Href}
            title={isAr ? 'كارت اللاعب بتاعي' : 'My player card'}
            description={isAr ? 'الكارت اللي الناس بتشوفه، وشاركه مع صحابك.' : 'What others see — share it with friends.'}
            icon={IdCard}
            stops={['#9333EA', '#1E1B4B']}
          />
        ) : null}
        <ProfileLinkCard
          href={"/leaderboard" as Href}
          title={isAr ? 'ترتيب اللاعبين' : 'Leaderboard'}
          description={isAr ? 'أعلى اللاعبين في الـ XP وترتيبك بينهم.' : 'Top players by XP and where you stand.'}
          icon={Trophy}
          stops={['#F59E0B', '#7C2D12']}
        />
        <ProfileLinkCard
          href={"/achievements" as Href}
          title={isAr ? 'الإنجازات' : 'Achievements'}
          description={isAr ? 'إنجازات بتدي كوينز و XP.' : 'Achievements that pay Coins and XP.'}
          icon={Award}
          stops={['#7C3AED', '#312E81']}
        />
      </View>

      <Text style={styles.section}>{t('profile.settings')}</Text>
      <GradientCard contentStyle={styles.card}>
        <Text style={styles.label}>{t('profile.language')}</Text>
        <LanguageSwitcher />
      </GradientCard>

      <OfflineDataCard />

      <Text style={styles.section}>{t('profile.about')}</Text>
      <GradientCard contentStyle={styles.card}>
        <View style={styles.between}>
          <Text style={styles.label}>{t('profile.version')}</Text>
          <Text numeric style={styles.muted}>
            {version}
          </Text>
        </View>
        <Text style={styles.muted}>{t('profile.dataNotice')}</Text>
        <Text style={styles.muted}>{t('common.disclaimer')}</Text>
      </GradientCard>

      {signedIn ? (
        <Pressable onPress={() => void onSignOut()} accessibilityRole="button" style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}>
          <LogOut size={16} color={colors.danger} />
          <Text style={styles.signOutText}>{t('account.signOut')}</Text>
        </Pressable>
      ) : null}
    </Screen>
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
