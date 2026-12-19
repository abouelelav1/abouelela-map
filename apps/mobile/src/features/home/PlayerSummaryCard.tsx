import { router, type Href } from 'expo-router';
import { Bell, ChevronLeft, ChevronRight, Flame, UserRound } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoinsPill, XpBar } from '@/components/cosmetics/WalletPills';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { useWallet } from '@/features/cosmetics/hooks';
import { useMyPlayerCard } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { useUnreadNotificationCount } from './hooks';

/** Home header card: who you are (name, Player ID, level, XP, Coins, streak) + inbox bell. Guests get a sign-in prompt. */
export function PlayerSummaryCard() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const me = useMyPlayerCard();
  const wallet = useWallet();
  const unread = useUnreadNotificationCount();
  const Chevron = isAr ? ChevronLeft : ChevronRight;

  if (!ready) return <SkeletonBlock height={132} rounded={radius.xl} />;

  if (!userId) {
    if (!isSupabaseConfigured()) return null;
    return (
      <GradientCard variant="highlight" contentStyle={styles.guest}>
        <View style={styles.row}>
          <View style={styles.avatar}>
            <UserRound size={20} color={colors.goldHighlight} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.title}>{isAr ? 'اعمل حسابك ببلاش' : 'Create your free account'}</Text>
            <Text style={styles.muted}>
              {isAr ? 'رقم لاعب، مستوى وXP، كوينز، إنجازات وبطولات.' : 'Player ID, level & XP, Coins, achievements and tournaments.'}
            </Text>
          </View>
        </View>
        <View style={styles.row}>
          <GradientButton label={isAr ? 'إنشاء حساب' : 'Sign up'} onPress={() => router.push('/auth/register')} style={styles.flex} />
          <GradientButton label={isAr ? 'دخول' : 'Log in'} variant="ghost" onPress={() => router.push('/auth/login')} style={styles.flex} />
        </View>
      </GradientCard>
    );
  }

  const card = me.card.data;
  const unreadCount = unread.data ?? 0;
  return (
    <GradientCard variant="highlight" glow contentStyle={styles.card}>
      <View style={styles.row}>
        <Pressable
          onPress={() => (me.playerNumber ? router.push(`/player/${me.playerNumber}` as Href) : router.push('/profile'))}
          accessibilityRole="link"
          style={({ pressed }) => [styles.identity, pressed && styles.pressed]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(card?.displayName ?? '?').trim().slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={styles.flex}>
            {card ? (
              <>
                <Text style={styles.title} numberOfLines={1}>
                  {card.displayName}
                </Text>
                <Text numeric style={styles.id}>
                  {formatPlayerNumber(card.playerNumber)} · {isAr ? `مستوى ${card.level}` : `Level ${card.level}`}
                </Text>
              </>
            ) : me.card.isError ? (
              <Text style={styles.muted}>{isAr ? 'مقدرناش نحمّل الكارت.' : 'Could not load your card.'}</Text>
            ) : (
              <SkeletonBlock width={140} height={34} rounded={radius.md} />
            )}
          </View>
          <Chevron size={18} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/notifications')}
          accessibilityRole="button"
          accessibilityLabel={isAr ? `الإشعارات، ${unreadCount} جديد` : `Notifications, ${unreadCount} new`}
          hitSlop={8}
          style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
        >
          <Bell size={20} color={colors.text} />
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text numeric style={styles.badgeText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <XpBar xp={wallet.data?.xpBalance ?? card?.xp ?? 0} />

      <View style={styles.row}>
        <CoinsPill coins={wallet.data?.coinsBalance ?? null} />
        <View style={styles.streak} accessibilityLabel={isAr ? `${card?.currentStreak ?? 0} أيام ورا بعض` : `${card?.currentStreak ?? 0}-day streak`}>
          <Flame size={14} color={colors.goldHighlight} />
          <Text numeric style={styles.streakText}>
            {card?.currentStreak ?? 0}
          </Text>
          <Text style={styles.muted}>{isAr ? 'يوم' : 'days'}</Text>
        </View>
        <View style={styles.flex} />
        <Pressable onPress={() => router.push('/missions')} accessibilityRole="link" hitSlop={6}>
          <Text style={styles.link}>{isAr ? 'المهام اليومية' : 'Daily missions'}</Text>
        </Pressable>
      </View>
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: spacing.lg, gap: spacing.md },
  guest: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.8 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.goldHighlight,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  id: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  bell: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    end: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.text, fontSize: 10, fontWeight: fontWeight.black },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
  },
  streakText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  link: { color: colors.primaryHover, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
