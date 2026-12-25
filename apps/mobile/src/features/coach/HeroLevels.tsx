import { MASTERY_LEVEL_LABELS, type Hero } from '@abouelela/shared';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { useHeroesByIds } from '@/db';
import { isLevel } from '@/domain/coach/progress';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

import { useCoachProgress, usePlayerHeroLevels } from './hooks';
import { LEVEL_COLORS } from './parts';

const openTest = (heroId: string) => router.push({ pathname: '/coach/test/[heroId]', params: { heroId } });
const openHero = (id: string) => router.push({ pathname: '/hero/[id]', params: { id } });

/** Tested heroes with the player's level in each. Nothing is drawn before the first test. */
export function HeroLevels({ levels, mine = true }: { levels: readonly { heroId: string; level: string; score: number }[]; mine?: boolean }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const sorted = [...levels].sort((a, b) => b.score - a.score || a.heroId.localeCompare(b.heroId)).slice(0, 12);
  const heroes = useHeroesByIds(sorted.map((x) => x.heroId));
  const byId = new Map((heroes.data ?? []).map((h) => [h.id, h]));
  const shown = sorted.flatMap((x) => { const hero = byId.get(x.heroId); return hero && isLevel(x.level) ? [{ hero, level: x.level, score: x.score }] : []; });
  if (!shown.length) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">{mine ? (isAr ? 'مستواك في الأبطال' : 'Your hero levels') : isAr ? 'مستواه في الأبطال' : 'Hero levels'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {shown.map(({ hero, level, score }) => (
          <Pressable key={hero.id} onPress={() => (mine ? openTest(hero.id) : openHero(hero.id))} accessibilityRole="link" accessibilityLabel={`${l(hero.name)}: ${MASTERY_LEVEL_LABELS[level][locale]}, ${score}%`} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
            <HeroAvatar hero={hero} size={54} ringColor={LEVEL_COLORS[level]} glow={false} />
            <Text style={styles.name} numberOfLines={1}>{l(hero.name)}</Text>
            <Text style={[styles.level, { color: LEVEL_COLORS[level] }]} numberOfLines={1}>{MASTERY_LEVEL_LABELS[level][locale]}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** On the player's own profile. */
export function MyHeroLevels() {
  const { progress } = useCoachProgress();
  return <HeroLevels levels={Object.entries(progress.heroes).map(([heroId, h]) => ({ heroId, level: h.level, score: h.best }))} />;
}
/** On a public card. A failed or hidden list is simply not shown. */
export function PlayerHeroLevels({ playerNumber, mine }: { playerNumber: number; mine: boolean }) {
  const levels = usePlayerHeroLevels(playerNumber);
  return <HeroLevels levels={levels.data ?? []} mine={mine} />;
}

/** The way into the test, on the hero's mastery tab. */
export function HeroTestButton({ hero }: { hero: Pick<Hero, 'id'> }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { progress } = useCoachProgress();
  const past = progress.heroes[hero.id];
  return (
    <View style={styles.test}>
      {past ? <Text style={[styles.past, { color: LEVEL_COLORS[past.level] }]}>{isAr ? `نتيجتك في الاختبار: ${MASTERY_LEVEL_LABELS[past.level].ar} (${past.best}%)` : `Your test result: ${MASTERY_LEVEL_LABELS[past.level].en} (${past.best}%)`}</Text> : null}
      <GradientButton label={isAr ? 'اختبر مستواك في البطل' : 'Test your level with this hero'} onPress={() => openTest(hero.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  row: { gap: spacing.md, paddingVertical: spacing.xs },
  hero: { width: 72, alignItems: 'center', gap: 1 },
  name: { color: colors.text, fontSize: 12, fontWeight: fontWeight.bold },
  level: { fontSize: 12, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
  test: { gap: spacing.xs },
  past: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
});
