import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { CalendarClock, ChevronLeft, ChevronRight, Trophy, Users } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { pickFeaturedTournament, seatsLeft } from '@/domain/tournaments/rules';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

import { useTournamentList } from './hooks';

/** The one tournament worth acting on now (open seats first, then live, then next). Hidden when there is none. */
export function FeaturedTournamentCard() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const Chevron = isAr ? ChevronLeft : ChevronRight;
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
        <SkeletonBlock height={132} rounded={radius.xl} />
      </View>
    );
  }
  // Errors and "nothing open" both collapse to the header + a light prompt: Home never shows a broken block.
  if (list.isError || !featured) {
    return (
      <View style={styles.section}>
        {header}
        <GradientCard contentStyle={styles.empty}>
          <View style={styles.emptyIcon}>
            <Trophy size={18} color={colors.goldHighlight} />
          </View>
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
    : when.toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <Animated.View entering={FadeInDown.delay(60).duration(240)} style={styles.section}>
      {header}
      <Pressable
        onPress={() => router.push(`/tournaments/${featured.id}` as Href)}
        accessibilityRole="link"
        style={({ pressed }) => pressed && styles.pressed}
      >
        <GradientCard variant="highlight" glow contentStyle={styles.card}>
          <View style={styles.topRow}>
            <View style={[styles.tag, live ? styles.tagLive : styles.tagOpen]}>
              <View style={[styles.dot, { backgroundColor: live ? colors.danger : colors.success }]} />
              <Text style={[styles.tagText, { color: live ? colors.danger : colors.success }]}>
                {live ? (isAr ? 'شغالة دلوقتي' : 'Live now') : isAr ? 'التسجيل مفتوح' : 'Registration open'}
              </Text>
            </View>
            <View style={styles.formatPill}>
              <Text numeric style={styles.format}>
                {featured.teamSize === 1 ? '1v1' : '5v5'} · BO{featured.bestOf}
              </Text>
            </View>
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {isAr ? featured.title.ar : featured.title.en}
          </Text>

          {featured.prizePool ? (
            <View style={styles.prizePill}>
              <LinearGradient colors={gradients.gold} style={styles.prizeIcon}>
                <Trophy size={12} color={colors.background} />
              </LinearGradient>
              <Text style={styles.prize} numberOfLines={1}>
                {isAr ? featured.prizePool.ar : featured.prizePool.en}
              </Text>
            </View>
          ) : null}

          <View style={styles.divider} />

          <View style={styles.footerRow}>
            <View style={styles.metaWrap}>
              <View style={styles.meta}>
                <Users size={14} color={colors.primaryHover} />
                <Text style={styles.muted}>
                  {isAr ? `${seats} مكان فاضي من ${featured.maxParticipants}` : `${seats} of ${featured.maxParticipants} spots left`}
                </Text>
              </View>
              {whenText ? (
                <View style={styles.meta}>
                  <CalendarClock size={14} color={colors.goldHighlight} />
                  <Text style={styles.muted}>
                    {live ? (isAr ? 'بدأت ' : 'Started ') : isAr ? 'يقفل ' : 'Closes '}
                    {whenText}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.ctaCircle}>
              <Chevron size={16} color={colors.goldHighlight} />
            </View>
          </View>
        </GradientCard>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  pressed: { opacity: 0.85 },
  card: { padding: spacing.lg, gap: spacing.sm },
  empty: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  emptyIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.goldMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  tagOpen: { backgroundColor: colors.successMuted, borderColor: colors.success },
  tagLive: { backgroundColor: colors.dangerMuted, borderColor: colors.danger },
  dot: { width: 6, height: 6, borderRadius: 3 },
  tagText: { fontSize: fontSize.xs, fontWeight: fontWeight.black },
  formatPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.glowBorder,
  },
  format: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  prizePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
  },
  prizeIcon: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  prize: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black, textAlign: 'left' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 2 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  metaWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  muted: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left', flexShrink: 1 },
  ctaCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
