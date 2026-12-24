import type { Hero } from '@abouelela/shared';
import { Lightbulb, ShieldQuestion } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import type { BanMotive, BanReading } from '@/domain/draft/brain';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** Why a ban was probably made, how to answer it, and who can replace the banned hero. */
export function BanReadingCard({ reading, heroById, onPick }: { reading: BanReading; heroById: Map<string, Hero>; onPick: (heroId: string) => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const hero = heroById.get(reading.heroId);
  if (!hero) return null;
  const name = (id: string) => (heroById.has(id) ? l(heroById.get(id)!.name) : id);
  const theirs = reading.side === 'enemies';

  const line = (m: BanMotive) => {
    switch (m.kind) {
      case 'protects':
        return t(`draft.motives.${m.official ? 'protects' : 'protects_editorial'}`, { hero: name(m.heroId), points: m.points.toFixed(1) });
      case 'breaks_combo':
        return t(theirs ? 'draft.motives.breaks_ours' : 'draft.motives.breaks_theirs', { hero: name(m.heroId), points: m.points.toFixed(1) });
      case 'meta_ban':
        return t('draft.motives.meta_ban', { rate: Math.round(m.rate * 100) });
      case 'high_win':
        return t('draft.motives.high_win', { rate: (m.rate * 100).toFixed(1) });
      case 'denies_lane':
        return t(theirs ? 'draft.motives.denies_ours' : 'draft.motives.denies_theirs', { lane: t(`lanes.${m.lane}`) });
      case 'comfort':
        return t('draft.motives.comfort');
    }
  };

  return (
    <GradientCard contentStyle={styles.card}>
      <View style={styles.head}>
        <View style={styles.banned}>
          <HeroAvatar hero={hero} size={44} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>{l(hero.name)}</Text>
          <Text style={[styles.side, { color: theirs ? colors.danger : colors.primaryHover }]}>{t(theirs ? 'draft.bannedByEnemy' : 'draft.bannedByUs')}</Text>
        </View>
      </View>
      {reading.motives.map((m, i) => (
        <View key={i} style={styles.line}>
          <ShieldQuestion size={14} color={i === 0 ? colors.goldHighlight : colors.textSecondary} />
          <Text style={[styles.text, i > 0 && styles.minor]}>{line(m)}</Text>
        </View>
      ))}
      {reading.punish ? (
        <View style={styles.block}>
          <View style={styles.line}>
            <Lightbulb size={14} color={colors.success} />
            <Text style={styles.text}>{t('draft.punish', { hero: name(reading.punish.heroId) })}</Text>
          </View>
          <HeroRow ids={reading.punish.with} heroById={heroById} onPick={onPick} />
        </View>
      ) : null}
      {reading.alternatives.length ? (
        <View style={styles.block}>
          <Text style={styles.title}>{t('draft.alternatives', { hero: l(hero.name) })}</Text>
          <HeroRow ids={reading.alternatives} heroById={heroById} onPick={onPick} />
        </View>
      ) : null}
    </GradientCard>
  );
}

function HeroRow({ ids, heroById, onPick }: { ids: string[]; heroById: Map<string, Hero>; onPick: (heroId: string) => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  return (
    <View style={styles.row}>
      {ids.map((id) => {
        const h = heroById.get(id);
        if (!h) return null;
        return (
          <Pressable key={id} onPress={() => onPick(id)} accessibilityRole="button" accessibilityLabel={`${t('draft.pick')} ${l(h.name)}`} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
            <HeroAvatar hero={h} size={42} glow={false} />
            <Text style={styles.optionName} numberOfLines={1}>
              {l(h.name)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  banned: { opacity: 0.55 },
  flex: { flex: 1 },
  name: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  side: { fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  text: { flex: 1, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  minor: { color: colors.textSecondary },
  block: { gap: spacing.xs, marginTop: spacing.xs },
  title: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  row: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  option: { alignItems: 'center', width: 62, gap: 2 },
  optionName: { color: colors.text, fontSize: fontSize.xs, textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
