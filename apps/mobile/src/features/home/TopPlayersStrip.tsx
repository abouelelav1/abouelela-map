import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Crown, Medal } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/ui/AppText';
import { GlowRing } from '@/components/ui/GlowRing';
import { GradientCard } from '@/components/ui/GradientCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { useXpLeaderboard } from '@/features/progression/hooks';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

const MEDAL_COLORS = [colors.goldHighlight, colors.textSecondary, colors.gold] as const;

/** Community pulse on Home: the top 3 players by XP, each opening their card. Hidden when empty. */
export function TopPlayersStrip() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const board = useXpLeaderboard();
  if (!isSupabaseConfigured() || board.isError) return null;
  const top = (board.data ?? []).slice(0, 3);
  if (!board.isPending && top.length === 0) return null;

  return (
    <Animated.View entering={FadeInDown.delay(90).duration(240)} style={styles.section}>
      <SectionHeader
        title={isAr ? 'أعلى اللاعيبة' : 'Top players'}
        subtitle={isAr ? 'ترتيب الـ XP على MOBA PRO' : 'XP ranking on MOBA PRO'}
        actionLabel={isAr ? 'الترتيب' : 'Leaderboard'}
        onAction={() => router.push('/leaderboard')}
        accent={colors.goldHighlight}
      />
      {board.isPending ? (
        <SkeletonBlock height={124} rounded={radius.xl} />
      ) : (
        <View style={styles.row}>
          {top.map((p, i) => {
            const isFirst = i === 0;
            const accent = MEDAL_COLORS[i] ?? colors.goldHighlight;
            const initials = p.displayName.trim().slice(0, 2).toUpperCase() || '?';
            const Icon = isFirst ? Crown : Medal;
            return (
              <Pressable
                key={p.playerNumber}
                onPress={() => router.push(`/player/${p.playerNumber}` as Href)}
                accessibilityRole="link"
                accessibilityLabel={`${i + 1}. ${p.displayName}`}
                style={({ pressed }) => [styles.flex, pressed && styles.pressed]}
              >
                <GradientCard variant={isFirst ? 'highlight' : 'surface'} glow={isFirst} contentStyle={styles.card}>
                  <Icon size={15} color={accent} />
                  <GlowRing size={46} color={accent}>
                    <LinearGradient colors={isFirst ? gradients.gold : gradients.accent} style={styles.avatar}>
                      <Text style={[styles.initials, isFirst && styles.initialsFirst]}>{initials}</Text>
                    </LinearGradient>
                  </GlowRing>
                  <View style={[styles.rankPill, { backgroundColor: accent }]}>
                    <Text numeric style={styles.rankText}>
                      #{i + 1}
                    </Text>
                  </View>
                  <Text style={styles.name} numberOfLines={1}>
                    {p.displayName}
                  </Text>
                  <Text numeric style={styles.meta}>
                    {formatPlayerNumber(p.playerNumber)}
                  </Text>
                  <View style={styles.xpPill}>
                    <Text numeric style={[styles.xp, { color: accent }]}>
                      {p.xp.toLocaleString('en-US')} XP
                    </Text>
                  </View>
                </GradientCard>
              </Pressable>
            );
          })}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  card: { alignItems: 'center', gap: 4, paddingVertical: spacing.md, paddingHorizontal: spacing.xs },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  initialsFirst: { color: colors.background },
  rankPill: { marginTop: -10, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, ...shadow.card },
  rankText: { color: colors.background, fontSize: 9, fontWeight: fontWeight.black },
  name: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'center', marginTop: 2 },
  meta: { color: colors.textSecondary, fontSize: 10 },
  xpPill: {
    marginTop: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
  },
  xp: { fontSize: 10, fontWeight: fontWeight.black },
});
