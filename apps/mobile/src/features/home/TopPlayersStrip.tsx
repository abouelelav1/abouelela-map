import { router, type Href } from 'expo-router';
import { Crown } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { useXpLeaderboard } from '@/features/progression/hooks';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const MEDALS = [colors.goldHighlight, '#CBD5E1', '#D97706'];

/** Community pulse on Home: the top 3 players by XP, each opening their card. Hidden when empty. */
export function TopPlayersStrip() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const board = useXpLeaderboard();
  if (!isSupabaseConfigured() || board.isError) return null;
  const top = (board.data ?? []).slice(0, 3);
  if (!board.isPending && top.length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionHeader
        title={isAr ? 'أعلى اللاعيبة' : 'Top players'}
        subtitle={isAr ? 'ترتيب الـ XP على MOBA PRO' : 'XP ranking on MOBA PRO'}
        actionLabel={isAr ? 'الترتيب' : 'Leaderboard'}
        onAction={() => router.push('/leaderboard')}
      />
      {board.isPending ? (
        <SkeletonBlock height={96} rounded={radius.xl} />
      ) : (
        <View style={styles.row}>
          {top.map((p, i) => (
            <Pressable
              key={p.playerNumber}
              onPress={() => router.push(`/player/${p.playerNumber}` as Href)}
              accessibilityRole="link"
              accessibilityLabel={`${i + 1}. ${p.displayName}`}
              style={({ pressed }) => [styles.flex, pressed && styles.pressed]}
            >
              <GradientCard contentStyle={styles.card}>
                <Crown size={16} color={MEDALS[i]} />
                <Text style={styles.name} numberOfLines={1}>
                  {p.displayName}
                </Text>
                <Text numeric style={styles.meta}>
                  {formatPlayerNumber(p.playerNumber)}
                </Text>
                <Text numeric style={styles.xp}>
                  {p.xp.toLocaleString('en-US')} XP
                </Text>
              </GradientCard>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  card: { alignItems: 'center', gap: 2, padding: spacing.md },
  name: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  meta: { color: colors.textSecondary, fontSize: fontSize.xs },
  xp: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
});
