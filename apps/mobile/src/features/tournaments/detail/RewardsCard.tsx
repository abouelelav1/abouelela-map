import { Image } from 'expo-image';
import { Gift, Trophy } from 'lucide-react-native';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { championLabel, PLACE_LABELS, resultShareMessage, rewardText } from '@/domain/tournaments/rewards';
import type { TournamentDetail } from '@/domain/tournaments/rules';
import { analytics } from '@/services/analytics';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Champion with sharing, rewards per place and the sponsor. */
export function RewardsCard({ detail, isAr }: { detail: TournamentDetail; isAr: boolean }) {
  const { rewards } = detail;
  const { sponsor, rewardsPaidAt } = detail.tournament;
  const champion = championLabel(detail);
  const message = resultShareMessage(detail, isAr);
  if (!champion && !rewards.length && !sponsor) return null;

  return (
    <GradientCard contentStyle={styles.card}>
      {champion ? (
        <>
          <View style={styles.row}>
            <Trophy size={20} color={colors.goldHighlight} />
            <Text style={styles.champion}>{isAr ? `البطل: ${champion}` : `Champion: ${champion}`}</Text>
          </View>
          <GradientButton
            label={isAr ? 'شارك النتيجة' : 'Share the result'}
            variant="gold"
            onPress={() => {
              if (!message) return;
              analytics.track({ name: 'tournament_result_shared' });
              void Share.share({ message }).catch(() => undefined);
            }}
          />
        </>
      ) : null}

      {rewards.length ? (
        <>
          <View style={styles.row}>
            <Gift size={16} color={colors.goldHighlight} />
            <Text style={styles.title}>{isAr ? 'جوايز كل لاعب' : 'Rewards per player'}</Text>
          </View>
          {rewards.map((r) => (
            <View key={r.place} style={styles.row}>
              <Text style={styles.place}>{PLACE_LABELS[r.place][isAr ? 'ar' : 'en']}</Text>
              <Text style={styles.amount}>{rewardText(r, isAr)}</Text>
            </View>
          ))}
          <Text style={styles.note}>
            {rewardsPaidAt
              ? isAr ? 'الجوايز اتوزعت على حسابات الفايزين.' : 'Rewards were added to the winners\' accounts.'
              : isAr ? 'الجوايز بتتوزع بعد مراجعة النتيجة النهائية.' : 'Rewards are paid after the final result is reviewed.'}
          </Text>
        </>
      ) : null}

      {sponsor ? (
        <Pressable
          disabled={!sponsor.url}
          onPress={() => {
            if (sponsor.url) void Linking.openURL(sponsor.url).catch(() => undefined);
          }}
          accessibilityRole={sponsor.url ? 'link' : undefined}
          style={styles.sponsor}
        >
          {sponsor.logoUrl ? <Image source={{ uri: sponsor.logoUrl }} style={styles.logo} contentFit="contain" /> : null}
          <Text style={styles.sponsorText}>{isAr ? `برعاية ${sponsor.name}` : `Sponsored by ${sponsor.name}`}</Text>
        </Pressable>
      ) : null}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  champion: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  title: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  place: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  amount: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  note: { color: colors.textSecondary, fontSize: fontSize.xs },
  sponsor: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
  logo: { width: 36, height: 36, borderRadius: radius.sm },
  sponsorText: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
