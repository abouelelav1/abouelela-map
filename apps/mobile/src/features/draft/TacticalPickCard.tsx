import type { Hero } from '@abouelela/shared';
import { router } from 'expo-router';
import { Ban, Link2, Swords, TriangleAlert } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import type { TacticalPick } from '@/domain/draft/tactics';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { pointsOf, reasonOf, riskOf, SYNERGY_NAMES } from './tacticsText';

const fit = (score: number) => (score >= 80 ? { ar: 'ممتاز', en: 'Excellent', color: colors.success } : score >= 62 ? { ar: 'قوي', en: 'Strong', color: colors.goldHighlight } : { ar: 'كويس', en: 'Fair', color: colors.textSecondary });

/** One suggested pick or ban: the tactical reason first, statistics last and small. */
export function TacticalPickCard({ pick, hero, heroById, kind, onApply }: { pick: TacticalPick; hero: Hero | undefined; heroById: ReadonlyMap<string, Hero>; kind: 'pick' | 'ban'; onApply: () => void }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  if (!hero) return null;
  const name = (id: string) => { const h = heroById.get(id); return h ? l(h.name) : id; };
  const ban = kind === 'ban';
  const f = fit(pick.score);
  const reason = reasonOf(pick.clauses, locale, name, t);
  const points = pointsOf(pick.clauses, locale, name, t);
  return (
    <GradientCard contentStyle={styles.card}>
      <View style={styles.head}>
        <Pressable onPress={() => router.push({ pathname: '/hero/[id]', params: { id: hero.id } })} accessibilityRole="link" accessibilityLabel={l(hero.name)}>
          <HeroAvatar hero={hero} size={52} showRoleBadge />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.name}>{l(hero.name)}</Text>
          <Text style={styles.muted}>{pick.lane ? t(`lanes.${pick.lane}`) : hero.roles.map((r) => t(`roles.${r}`)).join(' / ')}</Text>
        </View>
        <View style={styles.scoreBox} accessible accessibilityLabel={isAr ? `التقييم التكتيكي ${pick.score} من 100` : `Tactical rating ${pick.score} of 100`}>
          <Text numeric style={[styles.score, { color: ban ? '#FF8A8A' : f.color }]}>{pick.score}</Text>
          <Text style={[styles.fit, { color: ban ? '#FF8A8A' : f.color }]}>{ban ? (isAr ? 'خطورة' : 'Threat') : f[locale]}</Text>
        </View>
        <Pressable onPress={onApply} accessibilityRole="button" accessibilityLabel={`${ban ? t('draft.ban') : t('draft.pick')} ${l(hero.name)}`} style={({ pressed }) => [styles.apply, ban && styles.applyBan, pressed && styles.pressed]}>
          {ban ? <Ban size={14} color={colors.text} /> : <Swords size={14} color={colors.background} />}
          <Text style={[styles.applyText, ban && { color: colors.text }]}>{ban ? t('draft.ban') : t('draft.pick')}</Text>
        </Pressable>
      </View>

      <Text style={styles.reason}>{ban ? (isAr ? `لو سابوه ليهم: ${reason}` : `If they get this hero: ${reason}`) : reason}</Text>
      {points.map((p) => <Text key={p} style={styles.point}>{`•  ${p}`}</Text>)}

      {pick.synergies.length ? (
        <View style={styles.wrap}>
          {pick.synergies.map((s) => {
            const ally = heroById.get(s.heroId);
            return ally ? (
              <View key={s.heroId} style={[styles.synergy, ban && styles.synergyBan]} accessible accessibilityLabel={`${isAr ? 'تناغم مع' : 'Synergy with'} ${l(ally.name)}: ${SYNERGY_NAMES[s.how][locale]}`}>
                <Link2 size={13} color={ban ? '#FF8A8A' : colors.success} />
                <HeroAvatar hero={ally} size={24} glow={false} />
                <Text style={[styles.synergyText, ban && { color: '#FF8A8A' }]}>{SYNERGY_NAMES[s.how][locale]}</Text>
              </View>
            ) : null;
          })}
        </View>
      ) : null}
      {pick.risk && !ban ? (
        <View style={styles.risk}>
          <TriangleAlert size={14} color={colors.danger} />
          <Text style={styles.riskText}>{`${isAr ? 'خد بالك' : 'Careful'}: ${riskOf(pick.risk, locale, name)}.`}</Text>
        </View>
      ) : null}
      <Text style={styles.stats}>
        {isAr ? `للاطلاع: فوز ${(pick.stats.win * 100).toFixed(1)}%، بان ${(pick.stats.ban * 100).toFixed(0)}%` : `For reference: ${(pick.stats.win * 100).toFixed(1)}% wins, ${(pick.stats.ban * 100).toFixed(0)}% bans`}
      </Text>
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  name: { color: colors.text, fontSize: fontSize.md, lineHeight: 24, fontWeight: fontWeight.bold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
  scoreBox: { alignItems: 'center', minWidth: 44 },
  score: { fontSize: fontSize.xl, lineHeight: 28, fontWeight: fontWeight.black },
  fit: { fontSize: 11, lineHeight: 15, fontWeight: fontWeight.bold },
  apply: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, minHeight: 40, borderRadius: radius.md, backgroundColor: colors.goldHighlight },
  applyBan: { backgroundColor: 'rgba(239,68,68,0.85)' },
  applyText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
  reason: { color: colors.text, fontSize: fontSize.sm, lineHeight: 23, fontWeight: fontWeight.bold, textAlign: 'left' },
  point: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  synergy: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: `${colors.success}88`, backgroundColor: `${colors.success}1A`, borderRadius: 16, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  synergyBan: { borderColor: `${colors.danger}88`, backgroundColor: `${colors.danger}1A` },
  synergyText: { color: colors.success, fontSize: 12, fontWeight: fontWeight.bold },
  risk: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  riskText: { flex: 1, color: '#FF9C9C', fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  stats: { color: colors.textSecondary, fontSize: 11, textAlign: 'left' },
});
