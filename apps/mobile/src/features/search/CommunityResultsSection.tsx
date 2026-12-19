import { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import type { CommunityResults } from '@/domain/search/community';
import { formatPlayerNumber } from '@/domain/progression/rules';
import { forwardChevron } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/**
 * Players, teams and tournaments from the online search. Plain rows with existing tokens;
 * Gemini owns the final look.
 */
export function CommunityResultsSection({
  results,
  locale,
  onOpen,
}: {
  results: CommunityResults;
  locale: 'ar' | 'en';
  onOpen: (href: Href) => void;
}) {
  const isAr = locale === 'ar';
  return (
    <View style={styles.wrap}>
      {results.players.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={isAr ? 'لاعبين' : 'Players'} accent={colors.goldHighlight} />
          {results.players.map((p) => (
            <Row
              key={p.playerNumber}
              icon="person-circle-outline"
              title={p.displayName}
              subtitle={`${formatPlayerNumber(p.playerNumber)} · ${isAr ? 'مستوى' : 'Lv'} ${p.level} · ${p.countryCode}`}
              onPress={() => onOpen(`/player/${p.playerNumber}` as Href)}
            />
          ))}
        </View>
      ) : null}
      {results.teams.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={isAr ? 'فرق' : 'Teams'} accent={colors.primary} />
          {results.teams.map((t) => (
            <Row
              key={t.id}
              icon="people-outline"
              title={`${t.name} [${t.tag}]`}
              subtitle={isAr ? `${t.members} لاعب` : `${t.members} members`}
              onPress={() => onOpen(`/teams/${t.id}` as Href)}
            />
          ))}
        </View>
      ) : null}
      {results.tournaments.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={isAr ? 'بطولات' : 'Tournaments'} accent={colors.success} />
          {results.tournaments.map((t) => (
            <Row
              key={t.id}
              icon="trophy-outline"
              title={isAr ? t.title.ar : t.title.en}
              subtitle={`${t.teamSize}v${t.teamSize} · ${t.status}`}
              onPress={() => onOpen(`/tournaments/${t.id}` as Href)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Row({ icon, title, subtitle, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={colors.textSecondary} />
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name={forwardChevron()} size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  group: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.8 },
  flex: { flex: 1 },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.sm },
});
