import type { Hero } from '@abouelela/shared';
import { Check, X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import type { LaneDuel, TacticalReport, TeamRead } from '@/domain/draft/tactics';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { NEED_NAMES, PLANS } from './tacticsText';

type ById = ReadonlyMap<string, Hero>;
const Faces = ({ ids, heroById, ring }: { ids: readonly string[]; heroById: ById; ring: string }) => (
  <View style={styles.faces}>{ids.map((id) => { const h = heroById.get(id); return h ? <HeroAvatar key={id} hero={h} size={32} glow={false} ringColor={ring} /> : null; })}</View>
);

/** What our team has and lacks, how each team wins, and the lanes. */
export function TeamReads({ report, heroById }: { report: TacticalReport; heroById: ById }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { ours, theirs, duels, verdict } = report;
  const label = isAr
    ? { '-2': 'تشكيلتهم أقوى بوضوح', '-1': 'تشكيلتهم أحسن شوية', '0': 'التشكيلتين متقاربين', '1': 'تشكيلتك أحسن شوية', '2': 'تشكيلتك أقوى بوضوح' }[`${verdict}`]
    : { '-2': 'Their lineup is clearly stronger', '-1': 'Their lineup is slightly better', '0': 'The lineups are close', '1': 'Your lineup is slightly better', '2': 'Your lineup is clearly stronger' }[`${verdict}`];
  const color = verdict > 0 ? colors.success : verdict < 0 ? colors.danger : colors.goldHighlight;
  const both = ours.size >= 3 && theirs.size >= 3;
  return (
    <>
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.title}>{isAr ? 'قراية الدرافت' : 'Draft reading'}</Text>
        {both ? <Text style={[styles.verdict, { color }]}>{label}</Text> : <Text style={styles.muted}>{isAr ? 'ضيف 3 أبطال على الأقل من كل فريق عشان نقارن التشكيلتين.' : 'Add at least three heroes to each team to compare the lineups.'}</Text>}
      </GradientCard>
      <Composition team={ours} />
      <Plan team={ours} mine heroById={heroById} />
      <Plan team={theirs} mine={false} heroById={heroById} />
      {duels.length ? <Duels duels={duels} heroById={heroById} /> : null}
    </>
  );
}

function Composition({ team }: { team: TeamRead }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  return (
    <GradientCard contentStyle={styles.block}>
      <Text style={styles.title}>{isAr ? 'تشكيلة فريقك' : 'Your lineup'}</Text>
      {team.size === 0 ? (
        <Text style={styles.muted}>{isAr ? 'اختار أول بطل وهنقولك الفريق ناقصه إيه.' : 'Pick your first hero to see what the team lacks.'}</Text>
      ) : (
        team.bars.map((b) => (
          <View key={b.need} style={styles.bar} accessible accessibilityLabel={`${NEED_NAMES[b.need][locale]}: ${b.ok ? (isAr ? 'متوفر' : 'covered') : isAr ? 'ناقص' : 'missing'}`}>
            {b.ok ? <Check size={15} color={colors.success} /> : <X size={15} color={colors.danger} />}
            <Text style={styles.barName}>{NEED_NAMES[b.need][locale]}</Text>
            <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(4, Math.round(b.value * 100))}%`, backgroundColor: b.ok ? colors.success : colors.goldHighlight }]} /></View>
          </View>
        ))
      )}
      {team.peak !== null ? (
        <Text style={styles.muted}>
          {team.peak < 1.7 ? (isAr ? 'فريقك أقوى في أول الجيم: خلصوا بدري.' : 'Your team peaks early: finish the game early.') : team.peak > 2.3 ? (isAr ? 'فريقك أقوى في آخر الجيم: العبوا بهدوء في الأول.' : 'Your team peaks late: play the start calmly.') : isAr ? 'فريقك أقوى في نص الجيم: خدوا التيرتل والأبراج.' : 'Your team peaks mid game: take Turtle and towers.'}
        </Text>
      ) : null}
    </GradientCard>
  );
}

function Plan({ team, mine, heroById }: { team: TeamRead; mine: boolean; heroById: ById }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  if (!team.plan) return null;
  const p = PLANS[team.plan.kind];
  const color = mine ? tactical.blueTeam : tactical.redTeam;
  return (
    <GradientCard contentStyle={styles.block}>
      <Text style={[styles.title, { color }]}>{mine ? (isAr ? 'شرط فوزك (Win Condition)' : 'Your win condition') : isAr ? 'هما عايزين يكسبوا إزاي' : 'How they want to win'}</Text>
      <View style={styles.between}>
        <Text style={[styles.strong, styles.flex]}>{p.name[locale]}</Text>
        <Faces ids={team.plan.keys} heroById={heroById} ring={color} />
      </View>
      <Text style={styles.body}>{mine ? p.how[locale] : `${isAr ? 'توقفهم إزاي' : 'How to stop it'}: ${p.stop[locale]}`}</Text>
    </GradientCard>
  );
}

function Duels({ duels, heroById }: { duels: readonly LaneDuel[]; heroById: ById }) {
  const { t } = useTranslation();
  const isAr = useLocale().locale === 'ar';
  const words = (edge: LaneDuel['edge']) =>
    edge === 2 ? (isAr ? 'لصالحك جداً' : 'Clearly yours') : edge === 1 ? (isAr ? 'لصالحك' : 'Yours') : edge === 0 ? (isAr ? 'متعادل' : 'Even') : edge === -1 ? (isAr ? 'لصالحهم' : 'Theirs') : isAr ? 'صعب عليك' : 'Hard for you';
  return (
    <GradientCard contentStyle={styles.block}>
      <Text style={styles.title}>{isAr ? 'مواجهات اللاينات' : 'Lane matchups'}</Text>
      {duels.map((d) => (
        <View key={d.lane} style={styles.duel}>
          <Text style={styles.lane} numberOfLines={1}>{t(`lanes.${d.lane}`)}</Text>
          <Faces ids={[d.ally]} heroById={heroById} ring={tactical.blueTeam} />
          <Text style={styles.muted}>VS</Text>
          <Faces ids={[d.foe]} heroById={heroById} ring={tactical.redTeam} />
          <Text style={[styles.edge, { color: d.edge > 0 ? colors.success : d.edge < 0 ? '#FF8A8A' : colors.textSecondary }]}>{words(d.edge)}</Text>
        </View>
      ))}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  block: { padding: spacing.lg, gap: spacing.sm },
  title: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  verdict: { fontSize: fontSize.lg, lineHeight: 28, fontWeight: fontWeight.black, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  body: { color: colors.text, fontSize: fontSize.sm, lineHeight: 23, textAlign: 'left' },
  strong: { color: colors.text, fontSize: fontSize.md, lineHeight: 25, fontWeight: fontWeight.bold, textAlign: 'left' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  faces: { flexDirection: 'row', gap: 4 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barName: { width: 118, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: tactical.gunmetalDeep, borderWidth: 1, borderColor: tactical.steel, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  duel: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  lane: { width: 86, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  edge: { flex: 1, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'right' },
});
