import { router, type Href } from 'expo-router';
import { CalendarClock, Trophy, Users } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { pickFeaturedTournament, seatsLeft } from '@/domain/tournaments/rules';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { useTournamentList } from './hooks';

/** The one tournament worth acting on now (open seats first, then live, then next). Hidden when there is none. */
export function FeaturedTournamentCard() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const list = useTournamentList();
  const featured = useMemo(() => pickFeaturedTournament(list.data ?? [], Date.now()), [list.data]);

  if (!isSupabaseConfigured()) return null;
  const header = (
    <SectionHeader
      title={isAr ? 'بطولة مميزة' : 'Featured tournament'}
      subtitle={isAr ? 'دخول مجاني، والجوايز من الرعاة' : 'Free to enter, sponsor prizes'}
      actionLabel={isAr ? 'كل البطولات' : 'All tournaments'}
      onAction={() => router.push('/tournaments')}
      accent={colors.gold}
    />
  );
  if (list.isPending) {
    return (
      <View style={styles.section}>
        {header}
        <SkeletonBlock height={120} rounded={radius.xl} />
      </View>
    );
  }
  // Errors and "nothing open" both collapse to the header + a light prompt: Home never shows a broken block.
  if (list.isError || !featured) {
    return (
      <View style={styles.section}>
        {header}
        <GradientCard contentStyle={styles.empty}>
          <Trophy size={18} color={colors.textSecondary} />
          <Text style={styles.muted}>
            {list.isError
              ? isAr
                ? 'مقدرناش نحمّل البطولات دلوقتي.'
                : 'Could not load tournaments right now.'
              : isAr
                ? 'مفيش بطولة مفتوحة دلوقتي. هنبلغك أول ما تفتح واحدة.'
                : 'No open tournament right now. We will notify you when one opens.'}
          </Text>
        </GradientCard>
      </View>
    );
  }

  const live = featured.status === 'in_progress';
  const seats = seatsLeft(featured);
  const when = new Date(live ? featured.startsAt : featured.registrationClosesAt);
  const whenText = Number.isNaN(when.getTime())
    ? ''
    : when.toLocaleString(isAr ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <View style={styles.section}>
      {header}
      <Pressable
        onPress={() => router.push(`/tournaments/${featured.id}` as Href)}
        accessibilityRole="link"
        style={({ pressed }) => pressed && styles.pressed}
      >
        <GradientCard variant="highlight" glow contentStyle={styles.card}>
          <View style={styles.row}>
            <View style={[styles.tag, live ? styles.tagLive : styles.tagOpen]}>
              <Text style={styles.tagText}>{live ? (isAr ? 'شغالة دلوقتي' : 'Live') : isAr ? 'التسجيل مفتوح' : 'Registration open'}</Text>
            </View>
            <Text numeric style={styles.format}>
              {featured.teamSize === 1 ? '1v1' : '5v5'} · BO{featured.bestOf}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {isAr ? featured.title.ar : featured.title.en}
          </Text>
          {featured.prizePool ? (
            <Text style={styles.prize} numberOfLines={1}>
              🏆 {isAr ? featured.prizePool.ar : featured.prizePool.en}
            </Text>
          ) : null}
          <View style={styles.row}>
            <View style={styles.meta}>
              <Users size={14} color={colors.textSecondary} />
              <Text style={styles.muted}>
                {isAr ? `${seats} مكان فاضي من ${featured.maxParticipants}` : `${seats} of ${featured.maxParticipants} spots left`}
              </Text>
            </View>
            {whenText ? (
              <View style={styles.meta}>
                <CalendarClock size={14} color={colors.textSecondary} />
                <Text style={styles.muted}>
                  {live ? (isAr ? 'بدأت ' : 'Started ') : isAr ? 'التسجيل يقفل ' : 'Closes '}
                  {whenText}
                </Text>
              </View>
            ) : null}
          </View>
        </GradientCard>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  pressed: { opacity: 0.85 },
  card: { padding: spacing.lg, gap: spacing.sm },
  empty: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  tag: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagOpen: { backgroundColor: colors.successMuted },
  tagLive: { backgroundColor: colors.dangerMuted },
  tagText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  format: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  prize: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  muted: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left', flexShrink: 1 },
});
