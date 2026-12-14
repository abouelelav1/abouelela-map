import { Ionicons } from '@expo/vector-icons';
import { GAME_PHASES, type Hero, type HeroRatings } from '@abouelela/shared';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

import { Card, cardStyles } from './Card';

const PHASE_ICONS = { early: 'sunny-outline', mid: 'partly-sunny-outline', late: 'moon-outline' } as const;
const PHASE_COLORS = { early: colors.success, mid: colors.goldHighlight, late: colors.primaryHover } as const;
const RATING_KEYS: (keyof HeroRatings)[] = ['durability', 'offense', 'control', 'mobility', 'support'];

export function OverviewTab({ hero }: { hero: Hero }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const accent = roleColors[hero.roles[0] ?? 'fighter'];

  return (
    <View style={styles.stack}>
      <Card title={t('heroDetail.overview')}>
        <Text style={cardStyles.body}>{l(hero.overview)}</Text>
        <View style={cardStyles.wrapRow}>
          {hero.specialties.map((s) => (
            <View key={s.en} style={styles.specialty}>
              <Text style={styles.specialtyText}>{l(s)}</Text>
            </View>
          ))}
        </View>
        <View style={styles.lanes}>
          <Text style={cardStyles.muted}>{t('heroDetail.lanes')}:</Text>
          {hero.lanes.map((lane) => (
            <View key={lane} style={styles.lane}>
              <Text style={styles.laneText}>{t(`lanes.${lane}`)}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card title={t('heroDetail.ratings')}>
        {RATING_KEYS.map((key) => (
          <View key={key} style={styles.rating} accessible accessibilityLabel={`${t(`heroDetail.rating.${key}`)} ${hero.ratings[key]}/100`}>
            <Text style={styles.ratingLabel}>{t(`heroDetail.rating.${key}`)}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${hero.ratings[key]}%`, backgroundColor: accent }]} />
            </View>
            <Text style={styles.ratingValue}>{hero.ratings[key]}</Text>
          </View>
        ))}
        <Text style={cardStyles.muted}>{t('heroDetail.ratingsNote')}</Text>
      </Card>

      <Card title={t('heroDetail.tips')}>
        {GAME_PHASES.map((phase) => (
          <View key={phase} style={styles.phase}>
            <View style={[styles.phaseIcon, { backgroundColor: `${PHASE_COLORS[phase]}1F` }]}>
              <Ionicons name={PHASE_ICONS[phase]} size={18} color={PHASE_COLORS[phase]} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.phaseTitle, { color: PHASE_COLORS[phase] }]}>{t(`heroDetail.phase.${phase}`)}</Text>
              <Text style={cardStyles.body}>{l(hero.phaseTips[phase])}</Text>
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  specialty: { backgroundColor: colors.primaryMuted, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  specialtyText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  lanes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  lane: { borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  laneText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ratingLabel: { width: 96, color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.background, overflow: 'hidden', flexDirection: 'row' },
  fill: { height: '100%', borderRadius: 4 },
  ratingValue: { width: 30, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'right' },
  phase: { flexDirection: 'row', gap: spacing.md },
  phaseIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  phaseTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
});
