import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { CircleHelp, ArrowLeft, ArrowRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { gameAsset } from '@/assets';
import { HERO_SHADOWS } from '@/assets/heroShadows.generated';
import { ErrorState } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GAME_INFO, type ArcadeGame, type ArcadeStatus } from '@/domain/arcade/rules';
import { ArenaIcon, type ArenaArt } from '@/features/arcade/art';
import { useArcadeStatus } from '@/features/arcade/hooks';
import { RewardsHeader } from '@/features/arcade/RewardsHeader';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { showDialog } from '@/lib/dialog';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

const openGame = (game: ArcadeGame | 'wheel') => router.push({ pathname: '/arcade/[game]', params: { game } });

export default function ArcadeScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { t } = useTranslation();
  const { userId } = useAuthSession();
  const status = useArcadeStatus();
  const Back = isRTL() ? ArrowRight : ArrowLeft;
  const s = status.data;

  /** What the game can still pay today. */
  const prize = (game: ArcadeGame) => {
    const g = s?.games[game];
    if (!g) return isAr ? 'العب واكسب' : 'Play and earn';
    if (!g.active) return isAr ? 'مقفولة دلوقتي' : 'Closed for now';
    const left = userId ? g.coinsMax - g.coins : g.coinsMax;
    return left > 0 ? (isAr ? `لحد ${left} كوين` : `Up to ${left}`) : isAr ? 'خلصت النهارده' : 'Done today';
  };
  const help = () =>
    showDialog(isAr ? 'الجوايز بتتحسب إزاي؟' : 'How prizes work', isAr
      ? 'كل لعبة ليها حد كوينز و XP في اليوم، وبتقرب منه كل ما نتيجتك تعلى.\n\nالدخول 3 أيام ورا بعض بيزود الـ XP بنسبة 10%، و7 أيام بنسبة 20%.\n\nبعد 5 جولات في اليوم الصندوق بيفتح، والعجلة مجانية مرة كل يوم.\n\nكل حاجة هنا ببلاش، والكوينز بتشتري شكل البروفايل بس.'
      : 'Each game has a daily limit of Coins and XP. Better results get you there faster.\n\nThree days in a row add 10% XP, seven days add 20%.\n\nFive rounds in a day open the chest, and the wheel is free once a day.\n\nEverything here is free, and Coins only buy profile looks.');

  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={status.isRefetching && !status.isLoading} onRefresh={() => void status.refetch()} tintColor={colors.goldHighlight} colors={[colors.gold]} progressBackgroundColor={colors.surface} />}>
          <View style={styles.header}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel={t('heroDetail.back')} style={styles.corner}><Back size={20} color={colors.goldHighlight} /></Pressable>
            <View style={styles.heading}>
              <Text style={styles.title} accessibilityRole="header">{isAr ? 'ساحة الألعاب' : 'Games arena'}</Text>
              <Text style={styles.sub}>{isAr ? 'مركز التحديات والجوايز اليومية' : 'Daily challenges and prizes'}</Text>
            </View>
            <Pressable onPress={help} accessibilityRole="button" accessibilityLabel={isAr ? 'الجوايز بتتحسب إزاي؟' : 'How prizes work'} style={styles.corner}><CircleHelp size={20} color={colors.goldHighlight} /></Pressable>
          </View>

          <RewardsHeader status={s} />
          {status.isError && !s ? <ErrorState onRetry={() => void status.refetch()} /> : null}

          <Section icon="gamepad" title={isAr ? 'ألعاب موبايل ليجند' : 'Mobile Legends games'} sub={isAr ? 'تحديات أبطال، مهارة وذكاء' : 'Hero challenges of skill and wit'} />
          <View style={styles.grid}>
            <GameTile title={GAME_INFO.shadow[locale]} sub={isAr ? '10 ظلال في الجولة' : '10 shadows a round'} prize={prize('shadow')} onPress={() => openGame('shadow')}>
              <Image source={HERO_SHADOWS['atlas']} style={styles.shadow} contentFit="contain" accessible={false} />
              <Text style={[styles.mark, styles.markStart]}>؟</Text><Text style={[styles.mark, styles.markEnd]}>؟</Text>
            </GameTile>
            <GameTile title={GAME_INFO.counter[locale]} sub={isAr ? 'اختار البطل المضاد' : 'Pick the counter'} prize={prize('counter')} onPress={() => openGame('counter')}>
              <Image source={gameAsset('heroes', 'karina')} style={[styles.duel, { borderColor: colors.primaryHover }]} accessible={false} />
              <ArenaIcon name="versus" size={46} />
              <Image source={gameAsset('heroes', 'lancelot')} style={[styles.duel, { borderColor: colors.goldHighlight }]} accessible={false} />
            </GameTile>
            <GameTile soon title={isAr ? 'اختبار المهارات' : 'Skill quiz'} sub={isAr ? 'أسئلة قدرات الأبطال' : 'Questions on hero skills'} prize={isAr ? 'قريب' : 'Soon'}>
              {['gusion-s1', 'aamon-ultimate', 'selena-s2'].map((id, i) => <Image key={id} source={gameAsset('skills', id)} style={[styles.skill, { transform: [{ rotate: `${(i - 1) * 9}deg` }, { translateY: i === 1 ? -5 : 0 }] }]} accessible={false} />)}
            </GameTile>
            <GameTile soon title={isAr ? 'تخمين صوت البطل' : 'Guess the voice'} sub={isAr ? 'اسمع وخمّن العبارة' : 'Listen and guess'} prize={isAr ? 'قريب' : 'Soon'}><ArenaIcon name="voice" size={74} /></GameTile>
          </View>

          <Section icon="dice" title={isAr ? 'ألعاب سريعة للتسلية' : 'Quick games'} />
          <GameRow art="reaction" title={GAME_INFO.reaction[locale]} sub={isAr ? 'اختبر سرعة إيدك' : 'How fast is your hand?'} prize={prize('reaction')} isAr={isAr} onPress={() => openGame('reaction')} />
          <GameRow art="cards" title={GAME_INFO.memory[locale]} sub={isAr ? 'طابق البطاقات في أسرع وقت' : 'Match the cards quickly'} prize={prize('memory')} isAr={isAr} onPress={() => openGame('memory')} />
          <GameRow art="wheel" title={isAr ? 'عجلة الحظ اليومية' : 'Daily lucky wheel'} sub={isAr ? 'لفة مجانية كل يوم' : 'One free spin a day'} prize={wheelText(s, isAr)} isAr={isAr} onPress={() => openGame('wheel')} />
          <GameRow image={gameAsset('spells', 'retribution')} title={isAr ? 'تحدي الريتري' : 'Retribution game'} sub={isAr ? 'اخطف اللورد قبل الخصم' : 'Steal the Lord first'} prize={isAr ? '10 مراحل للتدريب' : '10 training levels'} isAr={isAr} onPress={() => router.push('/academy/train' as Href)} />
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const wheelText = (s: ArcadeStatus | undefined, isAr: boolean) => (s?.spun ? (isAr ? 'لفّيت النهارده' : 'Used today') : isAr ? 'كوينز أو XP أو قطعة نادرة' : 'Coins, XP or a rare piece');

function Section({ icon, title, sub }: { icon: ArenaArt; title: string; sub?: string }) {
  return (
    <View style={styles.section}>
      <ArenaIcon name={icon} size={40} />
      <View style={styles.flex}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
        {sub ? <Text style={styles.small}>{sub}</Text> : null}
      </View>
    </View>
  );
}

function GameTile({ title, sub, prize, soon, onPress, children }: { title: string; sub: string; prize: string; soon?: boolean; onPress?: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={soon} accessibilityRole="button" accessibilityState={{ disabled: Boolean(soon) }} accessibilityLabel={`${title}، ${prize}`} style={({ pressed }) => [styles.tile, pressed && styles.pressed, soon && styles.soon]}>
      <ChamferBox corners={soon ? tactical.steelLight : tactical.goldBright} cut={14} style={styles.tileBox}>
        <View style={styles.art}>{children}</View>
        <Text style={styles.tileTitle} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
        <Text style={styles.small} numberOfLines={1}>{sub}</Text>
        <Prize text={prize} coin={!soon} />
      </ChamferBox>
    </Pressable>
  );
}

function Prize({ text, coin }: { text: string; coin: boolean }) {
  return (
    <View style={[styles.prize, !coin && styles.prizeOff]}>
      {coin ? <ArenaIcon name="coin" size={16} /> : null}
      <Text style={[styles.prizeText, !coin && styles.prizeTextOff]} numberOfLines={1}>{text}</Text>
    </View>
  );
}

function GameRow({ art, image, title, sub, prize, isAr, onPress }: { art?: ArenaArt; image?: ReturnType<typeof gameAsset>; title: string; sub: string; prize: string; isAr: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}، ${prize}`} style={({ pressed }) => pressed && styles.pressed}>
      <ChamferBox stroke={tactical.goldEdge} style={styles.row}>
        {art ? <ArenaIcon name={art} size={58} /> : <Image source={image} style={styles.rowImage} accessible={false} />}
        <View style={styles.flex}>
          <Text style={styles.tileTitle} numberOfLines={1}>{title}</Text>
          <Text style={styles.small} numberOfLines={1}>{sub}</Text>
          <Text style={styles.rowPrize} numberOfLines={1}>{prize}</Text>
        </View>
        <GradientButton label={isAr ? 'العب' : 'Play'} variant="gold" />
      </ChamferBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  corner: { width: 44, height: 44, borderRadius: 8, borderWidth: 1.5, borderColor: tactical.steel, backgroundColor: tactical.gunmetal, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, alignItems: 'center' },
  title: { color: tactical.goldBright, fontSize: 28, lineHeight: 42, fontWeight: fontWeight.black, textAlign: 'center' },
  sub: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  section: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  sectionTitle: { color: tactical.goldBright, fontSize: fontSize.xl, lineHeight: 30, fontWeight: fontWeight.black, textAlign: 'left' },
  small: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { width: '47%', flexGrow: 1 },
  soon: { opacity: 0.7 },
  tileBox: { padding: spacing.md, gap: 3 },
  art: { height: 92, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  shadow: { width: 92, height: 92 },
  mark: { position: 'absolute', color: colors.goldHighlight, fontSize: 28, lineHeight: 40, fontWeight: fontWeight.black },
  markStart: { left: 8, top: 2, color: '#A855F7' },
  markEnd: { right: 8, bottom: 6 },
  duel: { width: 56, height: 56, borderRadius: 28, borderWidth: 2.5 },
  skill: { width: 46, height: 46, borderRadius: 9, borderWidth: 1.5, borderColor: colors.primaryHover },
  tileTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  prize: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: tactical.goldEdge, backgroundColor: colors.goldMuted },
  prizeOff: { borderColor: colors.border, backgroundColor: colors.chip },
  prizeText: { color: colors.goldHighlight, fontSize: 12, fontWeight: fontWeight.bold },
  prizeTextOff: { color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowImage: { width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: tactical.goldEdge },
  rowPrize: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  pressed: { opacity: 0.85 },
});
