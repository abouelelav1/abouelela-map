import { router, useLocalSearchParams } from 'expo-router';
import { Share2, UserCheck, UserPlus } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { formatPlayerNumber, parsePlayerNumber, playerShareMessage } from '@/domain/progression/rules';
import { useFollow, useMyPlayerCard, usePlayerCard } from '@/features/progression/hooks';
import { useLocale } from '@/hooks/useLocale';
import { analytics } from '@/services/analytics';
import { ProgressionError } from '@/services/progression/progressionService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Public player card: `mobapro://player/<number>`. Guests can view; signed-in players can follow. */
export default function PlayerCardScreen() {
  const { number } = useLocalSearchParams<{ number?: string }>();
  const playerNumber = parsePlayerNumber(String(number ?? ''));
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const card = usePlayerCard(playerNumber);
  const me = useMyPlayerCard();
  const isMe = playerNumber !== null && me.playerNumber === playerNumber;
  const follow = useFollow(isMe ? null : playerNumber);

  const viewed = useRef(false);
  useEffect(() => {
    if (card.data && !viewed.current) {
      viewed.current = true;
      analytics.track({ name: 'player_card_viewed', own: isMe });
    }
  }, [card.data, isMe]);

  const onShare = () => {
    if (!card.data) return;
    analytics.track({ name: 'player_card_shared', own: isMe });
    void Share.share({ message: playerShareMessage(card.data, isAr ? 'ar' : 'en') }).catch(() => undefined);
  };

  const onFollow = () => {
    if (!follow.signedIn) {
      router.push('/auth/login');
      return;
    }
    const next = !follow.following;
    analytics.track({ name: 'player_followed', follow: next });
    follow.toggle.mutate(next);
  };

  const notFound = playerNumber === null || (card.error instanceof ProgressionError && card.error.code === 'not_found');
  const offline = card.error instanceof ProgressionError && card.error.code === 'offline';
  const c = card.data;
  const since = c?.memberSince ? new Date(c.memberSince) : null;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          <BackHeader title={isAr ? 'كارت اللاعب' : 'Player card'} />

          {notFound ? (
            <EmptyState
              icon="person-outline"
              title={isAr ? 'اللاعب ده مش موجود' : 'Player not found'}
              message={isAr ? 'اتأكد من رقم اللاعب وجرّب تاني.' : 'Check the player ID and try again.'}
            />
          ) : card.isPending ? (
            <View style={styles.gapCol}>
              <SkeletonBlock height={150} rounded={radius.xl} />
              <SkeletonBlock height={160} rounded={radius.xl} />
            </View>
          ) : card.isError || !c ? (
            <ErrorState
              title={offline ? (isAr ? 'مفيش اتصال' : 'You are offline') : undefined}
              message={offline ? (isAr ? 'كارت اللاعب محتاج إنترنت.' : 'Player cards need a connection.') : undefined}
              onRetry={() => void card.refetch()}
            />
          ) : (
            <>
              <GradientCard variant="highlight" glow contentStyle={styles.hero}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{c.displayName.trim().slice(0, 2).toUpperCase() || '?'}</Text>
                </View>
                <Text style={styles.name} numberOfLines={1}>
                  {c.displayName}
                  {isMe ? (isAr ? ' (إنت)' : ' (you)') : ''}
                </Text>
                <Text numeric style={styles.id}>
                  {formatPlayerNumber(c.playerNumber)} · {isAr ? `مستوى ${c.level}` : `Level ${c.level}`}
                </Text>
                {since && !Number.isNaN(since.getTime()) ? (
                  <Text style={styles.since}>
                    {isAr ? 'عضو من ' : 'Member since '}
                    {since.toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' })}
                  </Text>
                ) : null}
                <View style={styles.actions}>
                  {isMe ? null : (
                    <Pressable
                      onPress={onFollow}
                      disabled={follow.toggle.isPending || follow.loading}
                      accessibilityRole="button"
                      accessibilityState={{ selected: follow.following }}
                      style={({ pressed }) => [styles.followBtn, follow.following && styles.following, pressed && styles.pressed]}
                    >
                      {follow.following ? <UserCheck size={16} color={colors.text} /> : <UserPlus size={16} color={colors.text} />}
                      <Text style={styles.followText}>
                        {follow.following ? (isAr ? 'متابَع' : 'Following') : isAr ? 'تابع' : 'Follow'}
                      </Text>
                    </Pressable>
                  )}
                  <Pressable onPress={onShare} accessibilityRole="button" style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}>
                    <Share2 size={16} color={colors.goldHighlight} />
                    <Text style={styles.shareText}>{isAr ? 'شارك الكارت' : 'Share card'}</Text>
                  </Pressable>
                </View>
                {follow.toggle.isError ? (
                  <Text style={styles.error}>{isAr ? 'مقدرناش نحدّث المتابعة. جرّب تاني.' : 'Could not update follow. Try again.'}</Text>
                ) : null}
              </GradientCard>

              <View style={styles.grid}>
                <StatTile value={c.xp.toLocaleString('en-US')} label="XP" icon="flash" accent={colors.primaryHover} style={styles.kpi} />
                <StatTile value={String(c.currentStreak)} label={isAr ? 'أيام ورا بعض' : 'Day streak'} icon="flame" accent={colors.goldHighlight} style={styles.kpi} />
                <StatTile value={String(c.followers)} label={isAr ? 'متابعين' : 'Followers'} icon="people" accent={colors.success} style={styles.kpi} />
                <StatTile value={String(c.following)} label={isAr ? 'بيتابع' : 'Following'} icon="person-add" accent={colors.primaryHover} style={styles.kpi} />
                <StatTile value={String(c.achievements)} label={isAr ? 'إنجازات' : 'Achievements'} icon="ribbon" accent={colors.goldHighlight} style={styles.kpi} />
                <StatTile
                  value={`${c.tournamentsWon}/${c.tournamentsPlayed}`}
                  label={isAr ? 'بطولات (فوز/لعب)' : 'Tournaments (won/played)'}
                  icon="trophy"
                  accent={colors.gold}
                  style={styles.kpi}
                />
              </View>

              {isMe ? (
                <GradientButton label={isAr ? 'إنجازاتي' : 'My achievements'} variant="ghost" onPress={() => router.push('/achievements')} />
              ) : null}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  gapCol: { gap: spacing.md },
  hero: { alignItems: 'center', gap: spacing.xs, padding: spacing.xl },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.goldHighlight,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black },
  name: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black },
  id: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  since: { color: colors.textSecondary, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  following: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  followText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.goldHighlight,
  },
  shareText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpi: { flexBasis: '31%', flexGrow: 1 },
});
