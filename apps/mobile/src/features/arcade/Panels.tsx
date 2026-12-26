import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ErrorState } from '@/components/ui';
import { AccountMark } from '@/components/ui/AccountMark';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { ARCADE_ERRORS, GAME_INFO, seconds, type ArcadeErrorCode, type ArcadeGame, type GameStatus, type RoundResult } from '@/domain/arcade/rules';
import { useLocale } from '@/hooks/useLocale';
import { keepLtr } from '@/lib/bidi';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { ArenaIcon, type ArenaArt } from './art';
import { useArcadeBoard } from './hooks';

const ART: Record<ArcadeGame, ArenaArt> = { shadow: 'gamepad', counter: 'versus', skill: 'xp', item: 'gem', reaction: 'reaction', memory: 'cards' };
export const timeText = (game: ArcadeGame, ms: number, isAr: boolean) => (game === 'memory' ? (isAr ? `${seconds(ms)} ثانية` : `${seconds(ms)} s`) : isAr ? `${ms} مللي ثانية` : `${ms} ms`);

function Payout({ icon, text }: { icon: ArenaArt; text: string }) {
  return (
    <View style={styles.pay}>
      <ArenaIcon name={icon} size={26} />
      <Text style={styles.payText}>{text}</Text>
    </View>
  );
}

/** Rules, today's prize, and the start button. */
export function Intro({ game, status, signedIn, busy, onStart }: { game: ArcadeGame; status: GameStatus | null; signedIn: boolean; busy: boolean; onStart: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const info = GAME_INFO[game];
  const left = status ? Math.max(0, status.coinsMax - status.coins) : null;
  const closed = status !== null && !status.active;
  return (
    <ChamferBox corners={tactical.goldEdge} cut={16} style={styles.box}>
      <ArenaIcon name={ART[game]} size={92} />
      <View style={styles.rules}>{info[isAr ? 'rulesAr' : 'rulesEn'].map((r) => <Text key={r} style={styles.rule}>{`•  ${r}`}</Text>)}</View>
      {!signedIn ? (
        <Text style={styles.note}>{isAr ? 'جولة تمرين. سجّل دخول عشان تكسب كوينز و XP.' : 'Practice round. Sign in to earn Coins and XP.'}</Text>
      ) : left === null ? null : left > 0 ? (
        <Payout icon="coin" text={isAr ? `فاضلك لحد ${left} كوين النهارده` : `Up to ${left} Coins left today`} />
      ) : (
        <Text style={styles.note}>{isAr ? 'أخدت جوايز اللعبة دي النهارده. العب للتمرين والصندوق اليومي.' : "You have today's prize. Play on for practice and the daily chest."}</Text>
      )}
      {status?.bestMs ? <Text style={styles.note}>{isAr ? `أحسن نتيجة ليك: ${timeText(game, status.bestMs, true)}` : `Your best: ${timeText(game, status.bestMs, false)}`}</Text> : null}
      <GradientButton label={closed ? ARCADE_ERRORS.unavailable[locale] : busy ? (isAr ? 'بنجهز الجولة…' : 'Getting ready…') : isAr ? 'ابدأ' : 'Start'} variant="gold" disabled={busy || closed} onPress={onStart} style={styles.wide} />
    </ChamferBox>
  );
}

export function Saving() {
  const { locale } = useLocale();
  return (
    <ChamferBox style={styles.box}>
      <ActivityIndicator size="large" color={colors.goldHighlight} />
      <Text style={styles.note}>{locale === 'ar' ? 'بنسجل جايزتك…' : 'Saving your prize…'}</Text>
    </ChamferBox>
  );
}

export function Failed({ code, onRetry, onPractice, onBack }: { code: ArcadeErrorCode; onRetry: (() => void) | null; onPractice: () => void; onBack: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  return (
    <ChamferBox style={styles.box}>
      <Text style={styles.title}>{ARCADE_ERRORS[code][locale]}</Text>
      {onRetry ? <GradientButton label={isAr ? 'ابعت النتيجة تاني' : 'Send the result again'} variant="gold" onPress={onRetry} style={styles.wide} /> : null}
      {code === 'offline' || code === 'limit' ? <GradientButton label={isAr ? 'العب تمرين من غير جوايز' : 'Practise without prizes'} variant="ghost" onPress={onPractice} style={styles.wide} /> : null}
      <GradientButton label={isAr ? 'ارجع' : 'Back'} variant="ghost" onPress={onBack} style={styles.wide} />
    </ChamferBox>
  );
}

export function Result({ game, result, practice, signedIn, onAgain }: { game: ArcadeGame; result: RoundResult; practice: boolean; signedIn: boolean; onAgain: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const main = result.timeMs !== null ? timeText(game, result.timeMs, isAr) : isAr ? `${result.score / 10} من 10 صح` : `${result.score / 10} of 10 right`;
  const cheer = result.score >= 80 ? (isAr ? 'أسطورة!' : 'Legendary!') : result.score >= 50 ? (isAr ? 'شغل حلو' : 'Nice work') : isAr ? 'المرة الجاية أحسن' : 'Better next time';
  return (
    <Animated.View entering={FadeInDown.duration(260)}>
      <ChamferBox corners={tactical.goldBright} cut={16} style={styles.box}>
        <Text style={styles.note}>{cheer}</Text>
        <Text style={styles.score} accessibilityRole="header">{main}</Text>
        {practice ? (
          <Text style={styles.note}>{signedIn ? (isAr ? 'جولة تمرين من غير جوايز.' : 'Practice round, no prizes.') : isAr ? 'سجّل دخول والعب بجوايز حقيقية.' : 'Sign in and play for real prizes.'}</Text>
        ) : result.coins > 0 || result.xp > 0 ? (
          <View style={styles.pays}>
            {result.coins > 0 ? <Payout icon="coin" text={isAr ? `${result.coins} كوين` : `${result.coins} Coins`} /> : null}
            {result.xp > 0 ? <Payout icon="xp" text={result.bonusXp ? (isAr ? `${keepLtr(`${result.xp} XP`)} و ${result.bonusXp} للسلسلة` : `${result.xp} XP + ${result.bonusXp} streak`) : `${result.xp} XP`} /> : null}
          </View>
        ) : (
          <Text style={styles.note}>{isAr ? 'أخدت كل جوايز اللعبة دي النهارده. الجولة اتحسبت للصندوق.' : "You already have today's full prize. This round counts for the chest."}</Text>
        )}
        {practice && !signedIn ? <GradientButton label={isAr ? 'سجّل دخول' : 'Sign in'} variant="gold" onPress={() => router.push('/auth/login')} style={styles.wide} /> : null}
        <GradientButton label={isAr ? 'العب تاني' : 'Play again'} variant={practice && !signedIn ? 'ghost' : 'gold'} onPress={onAgain} style={styles.wide} />
        <GradientButton label={isAr ? 'ساحة الألعاب' : 'Games arena'} variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/arcade'))} style={styles.wide} />
      </ChamferBox>
    </Animated.View>
  );
}

/** Best times of the last 7 days. */
export function Board({ game, refreshKey }: { game: 'reaction' | 'memory'; refreshKey: string }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const board = useArcadeBoard(game);
  const { refetch } = board;
  const last = useRef(refreshKey);
  useEffect(() => {
    if (last.current === refreshKey) return;
    last.current = refreshKey;
    void refetch();
  }, [refreshKey, refetch]);
  return (
    <View style={styles.board}>
      <Text style={styles.boardTitle} accessibilityRole="header">{isAr ? 'الأسرع في آخر 7 أيام' : 'Fastest in the last 7 days'}</Text>
      {board.isLoading ? <ActivityIndicator color={colors.goldHighlight} /> : board.isError && !board.data ? <ErrorState onRetry={() => void refetch()} /> : !board.data?.length ? (
        <Text style={styles.empty}>{isAr ? 'لسه محدش لعب الأسبوع ده. خليك أول واحد.' : 'Nobody has played this week. Be the first.'}</Text>
      ) : board.data.map((r) => (
        <Pressable key={r.playerNumber} onPress={() => router.push({ pathname: '/player/[number]', params: { number: String(r.playerNumber) } })} accessibilityRole="link" accessibilityLabel={`${r.rank}. ${r.name}, ${timeText(game, r.timeMs, isAr)}`} style={({ pressed }) => pressed && styles.pressed}>
          <ChamferBox stroke={r.mine ? colors.goldHighlight : undefined} style={styles.boardRow}>
            <Text numeric style={[styles.rank, r.rank <= 3 && styles.top]}>{`#${r.rank}`}</Text>
            <PlayerAvatar name={r.name} path={r.avatarPath} size={36} />
            <Text style={styles.name} numberOfLines={1}>{r.name}{r.mine ? (isAr ? ' (إنت)' : ' (you)') : ''}</Text>
            <AccountMark playerNumber={r.playerNumber} />
            <Text style={styles.time}>{timeText(game, r.timeMs, isAr)}</Text>
          </ChamferBox>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  rules: { alignSelf: 'stretch', gap: spacing.xs },
  rule: { color: colors.text, fontSize: fontSize.md, textAlign: 'left' },
  note: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'center' },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'center' },
  score: { color: colors.goldHighlight, fontSize: 32, lineHeight: 48, fontWeight: fontWeight.black, textAlign: 'center' },
  wide: { alignSelf: 'stretch' },
  pays: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  pay: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 999, borderWidth: 1, borderColor: tactical.goldEdge, backgroundColor: colors.goldMuted },
  payText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  board: { gap: spacing.sm },
  boardTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  empty: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  rank: { width: 34, color: colors.textSecondary, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  top: { color: colors.goldHighlight },
  name: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  time: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
});
