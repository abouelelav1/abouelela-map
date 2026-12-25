import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronLeft, ChevronRight, Flame, Sparkles, UserRound } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CoinsPill, XpBar } from '@/components/cosmetics/WalletPills';
import { Text } from '@/components/ui/AppText';
import { GlowRing } from '@/components/ui/GlowRing';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { ChamferButton, TacticalFrame } from '@/components/ui/TacticalFrame';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { useWallet } from '@/features/cosmetics/hooks';
import { useMyPlayerCard } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fontSize, fontWeight, gradients, radius, spacing, tactical } from '@/theme';

/** Home header card: who you are (name, Player ID, level, XP, Coins, streak). Guests get a sign-in prompt. */
export function PlayerSummaryCard() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const me = useMyPlayerCard();
  const wallet = useWallet();
  const Chevron = isAr ? ChevronLeft : ChevronRight;

  if (!ready) return <SkeletonBlock height={140} rounded={radius.xl} />;

  if (!userId) {
    if (!isSupabaseConfigured()) return null;
    return (
      <Animated.View entering={FadeInDown.duration(240)}>
        <TacticalFrame contentStyle={styles.guest}>
          <View style={styles.row}>
            <GlowRing size={50} color={colors.goldHighlight}>
              <LinearGradient colors={gradients.accent} style={styles.avatar}>
                <UserRound size={20} color={colors.goldHighlight} />
              </LinearGradient>
            </GlowRing>
            <View style={styles.flex}>
              <Text style={styles.title}>{isAr ? 'اعمل حسابك ببلاش' : 'Create your free account'}</Text>
              <Text style={styles.muted}>
                {isAr ? 'رقم لاعب، مستوى وXP، كوينز، إنجازات وبطولات.' : 'Player ID, level & XP, Coins, achievements and tournaments.'}
              </Text>
            </View>
          </View>
          <View style={styles.row}>
            <ChamferButton label={isAr ? 'إنشاء حساب' : 'Sign up'} chevrons={false} onPress={() => router.push('/auth/register')} style={styles.signUp} />
            <Pressable accessibilityRole="button" onPress={() => router.push('/auth/login')} style={({ pressed }) => [styles.login, pressed && styles.pressed]}>
              <Text style={styles.loginText}>{isAr ? 'دخول' : 'Log in'}</Text>
            </Pressable>
          </View>
        </TacticalFrame>
      </Animated.View>
    );
  }

  const card = me.card.data;
  return (
    <Animated.View entering={FadeInDown.duration(240)}>
      <TacticalFrame contentStyle={styles.card}>
        <View style={styles.row}>
          <Pressable
            onPress={() => (me.playerNumber ? router.push(`/player/${me.playerNumber}` as Href) : router.push('/profile'))}
            accessibilityRole="link"
            style={({ pressed }) => [styles.identity, pressed && styles.pressed]}
          >
            <GlowRing size={52} color={colors.goldHighlight}>
              <LinearGradient colors={gradients.primary} style={styles.avatar}>
                <Text style={styles.avatarText}>{(card?.displayName ?? '?').trim().slice(0, 2).toUpperCase()}</Text>
              </LinearGradient>
            </GlowRing>
            <View style={styles.flex}>
              {card ? (
                <>
                  <View style={styles.nameRow}>
                    <Text style={styles.title} numberOfLines={1}>
                      {card.displayName}
                    </Text>
                    <LinearGradient colors={gradients.gold} style={styles.levelBadge}>
                      <Text numeric style={styles.levelText}>
                        LV {card.level}
                      </Text>
                    </LinearGradient>
                  </View>
                  <Text numeric style={styles.id}>
                    {formatPlayerNumber(card.playerNumber)}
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
        </View>

        <XpBar xp={wallet.data?.xpBalance ?? card?.xp ?? 0} />

        <View style={styles.footer}>
          <CoinsPill coins={wallet.data?.coinsBalance ?? null} />
          <View style={styles.streak} accessibilityLabel={isAr ? `${card?.currentStreak ?? 0} أيام ورا بعض` : `${card?.currentStreak ?? 0}-day streak`}>
            <Flame size={14} color={colors.goldHighlight} />
            <Text numeric style={styles.streakText}>
              {card?.currentStreak ?? 0}
            </Text>
            <Text style={styles.muted}>{isAr ? 'يوم' : 'days'}</Text>
          </View>
          <View style={styles.flex} />
          <Pressable
            onPress={() => router.push('/missions')}
            accessibilityRole="link"
            hitSlop={6}
            style={({ pressed }) => [styles.missionsPill, pressed && styles.pressed]}
          >
            <Sparkles size={13} color={colors.goldHighlight} />
            <Text style={styles.link}>{isAr ? 'المهام اليومية' : 'Daily missions'}</Text>
          </Pressable>
        </View>
      </TacticalFrame>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: spacing.lg, gap: spacing.md },
  guest: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.85 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left', flexShrink: 1 },
  levelBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill },
  levelText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black },
  id: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left', marginTop: 1 },
  muted: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  signUp: { flex: 1.4 },
  login: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: tactical.steelLight, backgroundColor: tactical.gunmetalDeep },
  loginText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: colors.glowBorder,
  },
  streakText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  missionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.glowBorder,
  },
  link: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
});
