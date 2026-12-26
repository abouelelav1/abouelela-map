import { HERO_ROLES, MASTERY_LEVEL_LABELS, type HeroRole } from '@abouelela/shared';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { HeroPickerSheet } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { ErrorState, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { useHeroes } from '@/db';
import { coachRank, playlist } from '@/domain/coach/progress';
import { HeroLevels } from '@/features/coach/HeroLevels';
import { useCoachProgress, useDecide } from '@/features/coach/hooks';
import { LEVEL_COLORS, RankBadge } from '@/features/coach/parts';
import { ScenarioPlayer } from '@/features/coach/ScenarioPlayer';
import { Pills } from '@/features/community/parts';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { SCENARIOS } from '@/repositories/coachRepository';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** The AI coach: decisions on an animated map, and the way to each hero's level test. */
export default function CoachScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const heroes = useHeroes();
  const { progress, ready } = useCoachProgress();
  const decide = useDecide();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [role, setRole] = useState<HeroRole | 'all'>('all');
  const [picking, setPicking] = useState(false);
  /** The list is fixed when it opens, so solving a situation does not change the one on screen. */
  const [list, setList] = useState<string[] | null>(null);
  const [at, setAt] = useState(0);

  const start = (r: HeroRole | 'all') => {
    setRole(r);
    setList(playlist(SCENARIOS, r === 'all' ? null : r, progress.maps).map((s) => s.id));
    setAt(0);
    decide.reset();
  };
  if (ready && !list) start('all');

  const solved = SCENARIOS.filter((s) => (progress.maps[s.id] ?? 0) >= 100).length;
  const scenario = SCENARIOS.find((s) => s.id === list?.[at % Math.max(1, list.length)]);
  const next = () => {
    decide.reset();
    setAt(at + 1);
    scroller.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <ScrollView ref={scroller} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={isAr ? 'المدرب الذكي AI' : 'AI Coach'} subtitle={isAr ? 'اختبار الموقف' : 'Situation test'} />
          {heroes.isError ? (
            <ErrorState onRetry={() => void heroes.refetch()} />
          ) : !heroes.data || !scenario ? (
            <SkeletonList count={2} variant="detail" accessibilityLabel={t('common.loading')} />
          ) : (
            <>
              <RankBadge level={coachRank(solved, SCENARIOS.length)} />
              <Pills<HeroRole | 'all'>
                label={isAr ? 'اختار دورك' : 'Choose your role'}
                items={[{ key: 'all', label: isAr ? 'كل الأدوار' : 'All roles' }, ...HERO_ROLES.map((r) => ({ key: r, label: t(`roles.${r}`) }))]}
                value={role}
                onChange={start}
              />
              <View style={styles.between}>
                <View style={[styles.tag, { borderColor: LEVEL_COLORS[scenario.level] }]}>
                  <Text style={[styles.tagText, { color: LEVEL_COLORS[scenario.level] }]}>{`${isAr ? 'موقف' : 'Situation'} ${SCENARIOS.indexOf(scenario) + 1} • ${MASTERY_LEVEL_LABELS[scenario.level][locale]}`}</Text>
                </View>
                <Text style={styles.muted}>{isAr ? `حليت ${solved} من ${SCENARIOS.length}` : `${solved} of ${SCENARIOS.length} solved`}</Text>
              </View>
              <Text style={styles.title}>{l(scenario.title)}</Text>
              <ScenarioPlayer
                key={`${scenario.id}-${at}`}
                scenario={scenario}
                heroById={new Map(heroes.data.map((h) => [h.id, h]))}
                onDecide={(choice) => decide.mutate({ scenario, choice })}
                saved={decide.data}
                nextLabel={isAr ? 'الموقف اللي بعده' : 'Next situation'}
                onNext={next}
              />

              <View style={styles.test}>
                <Text style={styles.title}>{isAr ? 'اتعلم من ماتشات المحترفين' : 'Learn from pro matches'}</Text>
                <Text style={styles.muted}>{isAr ? 'لحظات حقيقية: حصل إيه، وليه، وتعمل إيه في الرانك، ومعاها اللقطة على يوتيوب.' : 'Real moments: what happened, why, and what to do in ranked, with the clip on YouTube.'}</Text>
                <GradientButton variant="ghost" label={isAr ? 'افتح الدروس' : 'Open the lessons'} onPress={() => router.push('/coach/lessons')} />
              </View>
              <View style={styles.test}>
                <Text style={styles.title}>{isAr ? 'اختبر مستواك في بطل' : 'Test your level with a hero'}</Text>
                <Text style={styles.muted}>{isAr ? '5 مواقف، وبعدها تعرف مستواك ونقاط ضعفك وتتدرب على إيه.' : 'Five situations, then your level, your weak points and what to train.'}</Text>
                <GradientButton label={isAr ? 'اختار البطل' : 'Choose a hero'} onPress={() => setPicking(true)} />
              </View>
              <HeroLevels levels={Object.entries(progress.heroes).map(([heroId, h]) => ({ heroId, level: h.level, score: h.best }))} />
              <Text style={styles.source}>{isAr ? 'المواقف والشرح من تحرير MOBA PRO، ولسه ماتراجعتش من لاعب محترف.' : 'Situations and explanations are MOBA PRO editorial, not yet reviewed by a pro player.'}</Text>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      <HeroPickerSheet visible={picking} title={isAr ? 'هتختبر نفسك في مين؟' : 'Which hero?'} onClose={() => setPicking(false)} onSelect={(h) => router.push({ pathname: '/coach/test/[heroId]', params: { heroId: h.id } })} />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tag: { borderWidth: 1, borderRadius: 14, paddingHorizontal: spacing.md, paddingVertical: 3 },
  tagText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  title: { color: colors.text, fontSize: fontSize.lg, lineHeight: 28, fontWeight: fontWeight.bold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  test: { gap: spacing.sm },
  source: { color: colors.textSecondary, fontSize: 12, textAlign: 'center' },
});
