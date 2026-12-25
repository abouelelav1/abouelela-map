import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Share2, UserCheck, UserPlus } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GEAR_TYPES } from '@abouelela/shared';

import { AvatarStage } from '@/components/avatar/AvatarStage';
import { StyledName } from '@/components/avatar/StyledName';
import { AvatarFrame } from '@/components/cosmetics/AvatarFrame';
import { usePlayerLoadout } from '@/features/cosmetics/hooks';
import { RarityTag } from '@/components/cosmetics/CosmeticVisuals';
import { warriorPower, warriorTier } from '@/domain/cosmetics/catalog';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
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
import { useFollow, useMyPlayerCard, usePlayerCard, usePlayerProfile } from '@/features/progression/hooks';
import { PlayerSafetyRow } from '@/features/moderation/PlayerSafetyRow';
import { PlayerProfileExtras } from '@/features/progression/PlayerProfileExtras';
import { PlayerHeroLevels } from '@/features/coach/HeroLevels';
import { useLocale } from '@/hooks/useLocale';
import { analytics } from '@/services/analytics';
import { ProgressionError } from '@/services/progression/progressionService';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing, tactical } from '@/theme';

/** Public player card: `mobapro://player/<number>`. Guests can view; signed-in players can follow. */
export default function PlayerCardScreen() {
  const { number } = useLocalSearchParams<{ number?: string }>();
  const playerNumber = parsePlayerNumber(String(number ?? ''));
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const card = usePlayerCard(playerNumber);
  const extras = usePlayerProfile(playerNumber);
  const me = useMyPlayerCard();
  const isMe = playerNumber !== null && me.playerNumber === playerNumber;
  const follow = useFollow(isMe ? null : playerNumber);

  const worn = usePlayerLoadout(playerNumber);
  const hasGear = GEAR_TYPES.some((type) => worn[type]);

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
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={isAr ? 'كارت اللاعب' : 'Player card'} />

          {notFound ? (
            <EmptyState
              icon="person-outline"
              title={isAr ? 'اللاعب ده مش موجود أو بروفايله مخفي' : 'Player not found or private'}
              message={isAr ? 'اتأكد من رقم اللاعب وجرّب تاني.' : 'Check the player ID and try again.'}
            />
          ) : card.isPending ? (
            <View style={styles.gapCol}>
              <SkeletonBlock height={190} rounded={radius.xl} />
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
              <Animated.View entering={FadeInDown.duration(260)}>
                <GradientCard variant="highlight" glow contentStyle={styles.hero}>
                  <View style={styles.avatarWrap}>
                    {worn.avatar_border ? (
                      <AvatarFrame size={92} config={worn.avatar_border.previewConfig} slug={worn.avatar_border.slug} rarity={worn.avatar_border.rarity}>
                        <PlayerAvatar name={c.displayName} path={extras.data?.avatarPath} size={92} />
                      </AvatarFrame>
                    ) : (
                      <PlayerAvatar name={c.displayName} path={extras.data?.avatarPath} size={92} ring={[tactical.goldBright, colors.gold, '#B45309']} />
                    )}
                    <LinearGradient colors={gradients.gold} style={[styles.levelPill, shadow.card]}>
                      <Text numeric style={styles.levelText}>
                        LV {c.level}
                      </Text>
                    </LinearGradient>
                  </View>

                  <StyledName name={`${c.displayName}${isMe ? (isAr ? ' (إنت)' : ' (you)') : ''}`} item={worn.name_style} style={styles.name} />
                  <View style={styles.idPill}>
                    <Text numeric style={styles.id}>
                      {formatPlayerNumber(c.playerNumber)}
                    </Text>
                  </View>
                  {since && !Number.isNaN(since.getTime()) ? (
                    <Text style={styles.since}>
                      {isAr ? 'عضو من ' : 'Member since '}
                      {since.toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' })}
                    </Text>
                  ) : null}

                  <View style={styles.actions}>
                    {isMe ? null : (
                      <Pressable
                        onPress={onFollow}
                        disabled={follow.toggle.isPending || follow.loading}
                        accessibilityRole="button"
                        accessibilityState={{ selected: follow.following }}
                        style={({ pressed }) => [styles.followWrap, pressed && styles.pressed]}
                      >
                        {follow.following ? (
                          <View style={[styles.followBtn, styles.following]}>
                            <UserCheck size={16} color={colors.text} />
                            <Text style={styles.followText}>{isAr ? 'متابَع' : 'Following'}</Text>
                          </View>
                        ) : (
                          <LinearGradient colors={gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.followBtn}>
                            <UserPlus size={16} color={colors.text} />
                            <Text style={styles.followText}>{isAr ? 'تابع' : 'Follow'}</Text>
                          </LinearGradient>
                        )}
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
              </Animated.View>

              <Animated.View entering={FadeInDown.delay(80).duration(260)} style={styles.grid}>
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
              </Animated.View>

              <PlayerHeroLevels playerNumber={c.playerNumber} mine={isMe} />
              {hasGear ? (
                <GradientCard contentStyle={styles.hero}>
                  <View style={styles.stageHead}>
                    <Text style={styles.followText}>{t('cosmetics.studio.playerStage')}</Text>
                    <RarityTag rarity={warriorTier(worn)} />
                  </View>
                  <AvatarStage loadout={worn} width={220} label={t('cosmetics.studio.playerStage')} />
                  <Text style={styles.power}>{t('cosmetics.studio.power', { value: warriorPower(worn, c.level).toLocaleString('en-US') })}</Text>
                </GradientCard>
              ) : null}
              <PlayerProfileExtras playerNumber={c.playerNumber} locale={locale} />
              {isMe ? null : <PlayerSafetyRow playerNumber={c.playerNumber} name={c.displayName} />}

              {isMe ? (
                <GradientButton label={isAr ? 'تعديل تفاصيل البروفايل' : 'Edit profile details'} variant="ghost" onPress={() => router.push('/account/profile-details' as Href)} />
              ) : null}
              {isMe ? (
                <GradientButton label={isAr ? 'إنجازاتي' : 'My achievements'} variant="gold" onPress={() => router.push('/achievements')} />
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
  avatarWrap: { alignItems: 'center', marginBottom: spacing.sm },
  avatar: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black },
  levelPill: { marginTop: -12, paddingHorizontal: spacing.md, paddingVertical: 3, borderRadius: radius.pill },
  levelText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black, letterSpacing: 0.5 },
  name: { fontSize: fontSize.xl, textAlign: 'center' },
  stageHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  power: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  idPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.glowBorder,
  },
  id: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  since: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  followWrap: { borderRadius: radius.pill, overflow: 'hidden' },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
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
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: colors.goldHighlight,
  },
  shareText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.85 },
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpi: { flexBasis: '31%', flexGrow: 1 },
});
