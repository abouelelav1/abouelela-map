import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { HeroAvatar, RoleBadge } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { useHeroesByIds } from '@/db';
import { rankBadgeArt } from '@/assets/uiArt';
import { LANGUAGE_LABELS, PLAY_TIME_LABELS, RANK_LABELS, rankBadgeKey, type ActivityEvent } from '@/domain/progression/profileExtras';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { usePlayerProfile } from './hooks';

/**
 * Bio, rank, roles, main heroes, languages, play times, showcase and activity for a player card.
 * Plain layout with existing components; Gemini owns the final look.
 */
export function PlayerProfileExtras({ playerNumber, locale }: { playerNumber: number; locale: 'ar' | 'en' }) {
  const isAr = locale === 'ar';
  const profile = usePlayerProfile(playerNumber);
  const heroes = useHeroesByIds(profile.data?.mainHeroes ?? []);

  if (profile.isPending) return <SkeletonBlock height={140} rounded={radius.xl} />;
  if (profile.isError || !profile.data) return null;
  const p = profile.data;
  const heroList = heroes.data ?? [];
  const hasAbout = p.bio || p.inGameRank || p.roles.length || heroList.length || p.languages.length || p.playTimes.length;

  return (
    <View style={styles.col}>
      {hasAbout ? (
        <GradientCard contentStyle={styles.card}>
          <Text style={styles.title}>{isAr ? 'عن اللاعب' : 'About'}</Text>
          {p.bio ? <Text style={styles.body}>{p.bio}</Text> : null}
          {p.inGameRank ? (
            <View style={styles.rankRow}>
            {rankBadgeKey(p.inGameRank) ? (
              <Image source={rankBadgeArt[rankBadgeKey(p.inGameRank)!]} style={styles.rankImg} contentFit="contain" />
            ) : null}
            <Text style={styles.body}>
              {isAr ? 'الرانك: ' : 'Rank: '}
              <Text style={styles.strong}>{RANK_LABELS[p.inGameRank]}</Text>
              <Text style={styles.muted}>{isAr ? ' (بيقول اللاعب)' : ' (self-reported)'}</Text>
            </Text>
            </View>
          ) : null}
          {p.roles.length ? (
            <View style={styles.wrap}>
              {p.roles.map((r) => (
                <RoleBadge key={r} role={r} />
              ))}
            </View>
          ) : null}
          {heroList.length ? (
            <View style={styles.wrap}>
              {heroList.map((h) => (
                <Pressable key={h.id} onPress={() => router.push({ pathname: '/hero/[id]', params: { id: h.id } })} accessibilityRole="link">
                  <HeroAvatar hero={h} size={44} glow={false} />
                </Pressable>
              ))}
            </View>
          ) : null}
          {p.languages.length ? (
            <Text style={styles.body}>
              {isAr ? 'اللغات: ' : 'Languages: '}
              {p.languages.map((l) => (isAr ? LANGUAGE_LABELS[l].ar : LANGUAGE_LABELS[l].en)).join(isAr ? '، ' : ', ')}
            </Text>
          ) : null}
          {p.playTimes.length ? (
            <Text style={styles.body}>
              {isAr ? 'بيلعب: ' : 'Plays: '}
              {p.playTimes.map((t) => (isAr ? PLAY_TIME_LABELS[t].ar : PLAY_TIME_LABELS[t].en)).join(isAr ? '، ' : ', ')}
            </Text>
          ) : null}
        </GradientCard>
      ) : null}

      {p.showcase.length ? (
        <GradientCard contentStyle={styles.card}>
          <Text style={styles.title}>{isAr ? 'إنجازات مميزة' : 'Showcase'}</Text>
          <View style={styles.wrap}>
            {p.showcase.map((s) => (
              <View key={s.slug} style={styles.chip}>
                <Text style={styles.chipText}>🏆 {isAr ? s.title.ar : s.title.en}</Text>
              </View>
            ))}
          </View>
        </GradientCard>
      ) : null}

      <GradientCard contentStyle={styles.card}>
        <Text style={styles.title}>{isAr ? 'آخر نشاط' : 'Recent activity'}</Text>
        {p.activity === null ? (
          <Text style={styles.muted}>{isAr ? 'اللاعب مخبّي نشاطه.' : 'This player hides their activity.'}</Text>
        ) : p.activity.length === 0 ? (
          <Text style={styles.muted}>{isAr ? 'لسه مفيش نشاط.' : 'No activity yet.'}</Text>
        ) : (
          p.activity.map((e, i) => <ActivityRow key={`${e.type}-${e.at}-${i}`} event={e} isAr={isAr} />)
        )}
      </GradientCard>
    </View>
  );
}

function ActivityRow({ event, isAr }: { event: ActivityEvent; isAr: boolean }) {
  const verb =
    event.type === 'achievement'
      ? isAr
        ? 'كسب إنجاز'
        : 'Earned'
      : event.type === 'tournament_won'
        ? isAr
          ? 'كسب بطولة'
          : 'Won'
        : isAr
          ? 'دخل بطولة'
          : 'Joined';
  const date = new Date(event.at);
  const content = (
    <View style={styles.activity}>
      <Text style={styles.body} numberOfLines={1}>
        {event.type === 'achievement' ? '🏅 ' : event.type === 'tournament_won' ? '🏆 ' : '🎮 '}
        {verb} <Text style={styles.strong}>{isAr ? event.title.ar : event.title.en}</Text>
      </Text>
      {!Number.isNaN(date.getTime()) ? (
        <Text style={styles.muted}>{date.toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' })}</Text>
      ) : null}
    </View>
  );
  return event.tournamentId ? (
    <Pressable onPress={() => router.push(`/tournaments/${event.tournamentId}` as Href)} accessibilityRole="link">
      {content}
    </Pressable>
  ) : (
    content
  );
}

const styles = StyleSheet.create({
  col: { gap: spacing.md },
  card: { padding: spacing.md, gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  body: { color: colors.text, fontSize: fontSize.sm },
  strong: { color: colors.text, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rankImg: { width: 44, height: 44 },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  chipText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  activity: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, minHeight: 32 },
});
