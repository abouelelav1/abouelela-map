import { useLocalSearchParams, router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GAME_INFO, isArcadeGame, type ArcadeGame } from '@/domain/arcade/rules';
import { useArcadeData, useArcadeStatus, useRound } from '@/features/arcade/hooks';
import { MemoryGame } from '@/features/arcade/MemoryGame';
import { Board, Failed, Intro, Result, Saving } from '@/features/arcade/Panels';
import { QuizGame } from '@/features/arcade/QuizGame';
import { ReactionGame } from '@/features/arcade/ReactionGame';
import { WheelGame } from '@/features/arcade/WheelGame';
import { useLocale } from '@/hooks/useLocale';
import { spacing } from '@/theme';

export default function ArcadeGameScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { game } = useLocalSearchParams<{ game: string }>();
  const title = game === 'wheel' ? (isAr ? 'عجلة الحظ اليومية' : 'Daily lucky wheel') : isArcadeGame(game) ? GAME_INFO[game][locale] : '';
  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right', 'bottom']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={title} />
          {game === 'wheel' ? <WheelGame /> : isArcadeGame(game) ? <Play key={game} game={game} /> : (
            <EmptyState icon="game-controller-outline" title={isAr ? 'اللعبة دي مش موجودة' : 'This game does not exist'} actionLabel={isAr ? 'ساحة الألعاب' : 'Games arena'} onAction={() => router.replace('/arcade')} />
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function Play({ game }: { game: ArcadeGame }) {
  const { t } = useTranslation();
  const data = useArcadeData();
  const status = useArcadeStatus();
  const { phase, start, startPractice, finish, signedIn } = useRound(game, data);
  if (data.failed) return <ErrorState onRetry={data.retry} />;
  if (!data.ready) return <SkeletonList count={3} accessibilityLabel={t('common.loading')} />;

  const board = game === 'reaction' || game === 'memory' ? <Board game={game} refreshKey={phase.step} /> : null;
  switch (phase.step) {
    case 'playing': {
      const { round, key } = phase;
      if (game === 'reaction') return <ReactionGame key={key} round={round} onDone={(a, local) => finish(round, a, local)} />;
      if (game === 'memory') return <MemoryGame key={key} data={data} onDone={(a, local) => finish(round, a, local)} />;
      return <QuizGame key={key} game={game} round={round} data={data} onDone={(a, local) => finish(round, a, local)} />;
    }
    case 'saving':
      return <Saving />;
    case 'failed':
      return <Failed code={phase.code} onRetry={phase.retry} onPractice={startPractice} onBack={() => (router.canGoBack() ? router.back() : router.replace('/arcade'))} />;
    case 'done':
      return (
        <>
          <Result game={game} result={phase.result} practice={phase.practice} signedIn={signedIn} onAgain={start} />
          {board}
        </>
      );
    default:
      return (
        <>
          <Intro game={game} status={status.data?.games[game] ?? null} signedIn={signedIn} busy={phase.step === 'starting'} onStart={start} />
          {board}
        </>
      );
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl, flexGrow: 1 },
});
