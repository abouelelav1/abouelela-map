import { MASTERY_LEVEL_LABELS, type DrillFocus, type MasteryLevel, type OptionKey } from '@abouelela/shared';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import type { Saved } from './hooks';
import { OPTION_COLORS } from './TacticalMapSimulator';

export const LEVEL_COLORS: Record<MasteryLevel, string> = { beginner: colors.success, intermediate: '#38BDF8', pro: '#A855F7', master: colors.goldHighlight };
export const FOCUS_NAMES: Record<DrillFocus, { ar: string; en: string }> = {
  combo: { ar: 'الكومبو', en: 'Combos' },
  timing: { ar: 'التوقيت', en: 'Timing' },
  map: { ar: 'قراءة الخريطة', en: 'Map reading' },
  farm: { ar: 'الفارم', en: 'Farming' },
  positioning: { ar: 'التمركز', en: 'Positioning' },
};
/** For heroes without a mastery plan. */
export const FOCUS_ADVICE: Record<DrillFocus, { ar: string; en: string }> = {
  combo: { ar: 'ادخل وضع التدريب 5 دقايق قبل كل جيم وكرر الكومبو الأساسي لحد ما يطلع من غير تفكير.', en: 'Spend five minutes in Practice before each game repeating your main combo until it needs no thought.' },
  timing: { ar: 'في الجيم الجاي عد مهارات التحكم اللي الخصم صرفها قبل ما تدخل أي فايت.', en: 'Next game, count the control skills they have used before you enter a fight.' },
  map: { ar: 'بص على الخريطة كل 5 ثواني، وقول لنفسك مين مش ظاهر.', en: 'Look at the map every five seconds and name who is missing.' },
  farm: { ar: 'خلص موجتك قبل أي روتيشن، وقارن فارمك بخصمك عند الدقيقة 6.', en: 'Clear your wave before every rotation, and compare your farm with your opponent at minute 6.' },
  positioning: { ar: 'في الإعادة وقف عند كل موتة: كنت قدام مين، وكان مكانك الصح فين؟', en: 'In the replay, stop at each death: who were you ahead of, and where should you have stood?' },
};

/** The coach, drawn in the app: a small robot. */
export function CoachAvatar({ size = 60 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="coachBg" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3B2A78" /><Stop offset="1" stopColor="#12101F" /></LinearGradient>
          <LinearGradient id="coachHead" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F4F7FF" /><Stop offset="1" stopColor="#9FA9C9" /></LinearGradient>
        </Defs>
        <Circle cx={50} cy={50} r={47} fill="url(#coachBg)" stroke={colors.goldHighlight} strokeWidth={3} />
        <Path d="M50 14v10" stroke="#C6CCE4" strokeWidth={3.5} strokeLinecap="round" />
        <Circle cx={50} cy={13} r={4.5} fill={colors.goldHighlight} />
        <Rect x={17} y={39} width={9} height={18} rx={4} fill="#7C3AED" />
        <Rect x={74} y={39} width={9} height={18} rx={4} fill="#7C3AED" />
        <Rect x={23} y={24} width={54} height={44} rx={18} fill="url(#coachHead)" />
        <Rect x={30} y={33} width={40} height={25} rx={11} fill="#161129" />
        <Circle cx={41} cy={44} r={4.6} fill="#7FE7FF" />
        <Circle cx={59} cy={44} r={4.6} fill="#7FE7FF" />
        <Path d="M44 51q6 4.5 12 0" stroke="#7FE7FF" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M31 86q2-16 19-16t19 16q-19 9-38 0z" fill="url(#coachHead)" />
        <Path d="M50 74l5 3v5l-5 4-5-4v-5z" fill={colors.goldHighlight} />
      </Svg>
    </View>
  );
}

/** Winged badge with the player's coach rank. */
export function RankBadge({ level }: { level: MasteryLevel }) {
  const { locale } = useLocale();
  const feather = (y: number, w: number) => `M100 ${y}L${100 - w} ${y - 15}l6 12 -8 -1 10 9 ${w - 14} 4z`;
  return (
    <View style={styles.badge} accessible accessibilityLabel={`${locale === 'ar' ? 'رتبتك مع المدرب' : 'Your coach rank'}: ${MASTERY_LEVEL_LABELS[level][locale]}`}>
      <Svg width={236} height={78} viewBox="0 0 300 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="wing" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFE9A8" /><Stop offset="1" stopColor="#B7791F" /></LinearGradient>
          <LinearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#4C2A9A" /><Stop offset="1" stopColor="#1B1236" /></LinearGradient>
        </Defs>
        {[0, 1].map((side) => (
          <G key={side} transform={side ? 'translate(300 0) scale(-1 1)' : undefined}>
            {[[34, 84], [50, 72], [66, 56]].map(([y, w]) => <Path key={y} d={feather(y!, w!)} fill="url(#wing)" stroke="#5B3A0B" strokeWidth={1.2} strokeLinejoin="round" />)}
          </G>
        ))}
        <Polygon points="78,22 222,22 240,50 222,80 78,80 60,50" fill="url(#plate)" stroke="url(#wing)" strokeWidth={4} strokeLinejoin="round" />
        <Path d="M150 4l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="url(#wing)" stroke="#5B3A0B" strokeWidth={1} />
      </Svg>
      <Text style={styles.badgeTop}>HERO MASTERY</Text>
      <Text style={[styles.badgeText, { color: LEVEL_COLORS[level] }]}>{MASTERY_LEVEL_LABELS[level][locale]}</Text>
    </View>
  );
}

export function CoachSays({ children, title }: { children: string; title?: string }) {
  const isAr = useLocale().locale === 'ar';
  return (
    <View style={styles.says}>
      <CoachAvatar />
      <View style={styles.flex}>
        <Text style={styles.coachName}>{title ?? (isAr ? 'المدرب الذكي AI' : 'AI Coach')}</Text>
        <Text style={styles.question} accessibilityLiveRegion="polite">{children}</Text>
      </View>
    </View>
  );
}

export type Mark = 'right' | 'okay' | 'wrong' | null;
const MARK_COLORS = { right: colors.success, okay: colors.goldHighlight, wrong: colors.danger } as const;
export const markOf = (grade: number): Exclude<Mark, null> => (grade === 100 ? 'right' : grade === 50 ? 'okay' : 'wrong');

const AR_LETTERS: Record<OptionKey, string> = { a: 'أ', b: 'ب', c: 'ج' };
/** One of the three decisions. On a map question the letter is the spot's own (A, B, C). */
export function OptionCard({ optionKey, label, tag, selected, mark, onMap, onPress }: { optionKey: OptionKey; label: string; tag?: string; selected: boolean; mark: Mark; onMap?: boolean; onPress?: () => void }) {
  const isAr = useLocale().locale === 'ar';
  const color = mark ? MARK_COLORS[mark] : OPTION_COLORS[optionKey];
  const letter = isAr && !onMap ? AR_LETTERS[optionKey] : optionKey.toUpperCase();
  const said = mark === 'right' ? (isAr ? 'القرار الصح' : 'The right call') : mark === 'okay' ? (isAr ? 'مقبول' : 'Acceptable') : mark === 'wrong' ? (isAr ? 'غلط' : 'Wrong') : '';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled: !onPress }}
      accessibilityLabel={`${letter}. ${label}${tag ? `. ${tag}` : ''}${said ? `. ${said}` : ''}`}
      style={({ pressed }) => [styles.option, { borderColor: selected || mark ? color : `${color}66`, backgroundColor: `${color}${selected || mark ? '2B' : '12'}` }, pressed && styles.pressed]}
    >
      <View style={[styles.letter, { borderColor: color }]}><Text style={[styles.letterText, { color }]}>{letter}</Text></View>
      <View style={styles.optionBody}>
        <Text style={styles.optionText}>{label}</Text>
        {tag ? <View style={[styles.tag, { borderColor: `${color}66` }]}><Text style={[styles.tagText, { color }]}>{tag}</Text></View> : null}
      </View>
      <View style={[styles.radio, { borderColor: selected ? color : tactical.steelLight }]}>{selected ? <View style={[styles.radioDot, { backgroundColor: color }]} /> : null}</View>
    </Pressable>
  );
}

export function Verdict({ grade }: { grade: number }) {
  const isAr = useLocale().locale === 'ar';
  const mark = markOf(grade);
  const text = { right: isAr ? 'قرار صح' : 'Good call', okay: isAr ? 'مقبول، بس فيه أحسن' : 'It works, but there is better', wrong: isAr ? 'القرار ده غلط' : 'That was a mistake' }[mark];
  return <Text style={[styles.verdict, { color: MARK_COLORS[mark] }]} accessibilityLiveRegion="polite">{text}</Text>;
}

/** What the decision or the test earned, or why nothing was paid. */
export function PrizeLine({ saved, test }: { saved: Saved | undefined; test?: boolean }) {
  const isAr = useLocale().locale === 'ar';
  if (!saved) return null;
  if (saved.status === 'saved') {
    const { coins, xp } = saved.prize;
    if (coins + xp === 0) return test ? <Text style={styles.note}>{isAr ? 'النتيجة اتحفظت في بروفايلك.' : 'Saved to your profile.'}</Text> : null;
    return (
      <Animated.View entering={FadeInDown.duration(300)} style={styles.prizes} accessible accessibilityLiveRegion="polite">
        {xp > 0 ? <View style={[styles.prize, styles.prizeXp]}><Text numeric style={styles.prizeText}>{`+${xp} XP`}</Text></View> : null}
        {coins > 0 ? <View style={styles.prize}><Text numeric style={[styles.prizeText, { color: colors.goldHighlight }]}>{`+${coins} Coins`}</Text></View> : null}
      </Animated.View>
    );
  }
  const text = {
    guest: isAr ? 'سجل دخول عشان تكسب XP وكوينز وتحفظ مستواك.' : 'Log in to earn XP and Coins and keep your level.',
    today: isAr ? 'المحاولة دي للتدريب. الاختبار بيتحسب مرة في اليوم لكل بطل.' : 'This try was practice. A hero test counts once a day.',
    offline: isAr ? 'إنت أوفلاين: النتيجة على الموبايل بس، من غير جوايز.' : 'You are offline: the result stays on this phone, without prizes.',
    error: isAr ? 'مقدرناش نسجل النتيجة على حسابك. هي محفوظة على الموبايل ده.' : 'We could not save this to your account. It is kept on this phone.',
  }[saved.why];
  return <Text style={styles.note}>{text}</Text>;
}

/** Steel card with purple rim lines, as in the owner's coach design. */
export function CoachCard({ children }: { children: ReactNode }) {
  return <ChamferBox corners="#7C5CFF" cut={14} style={styles.card}>{children}</ChamferBox>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  badge: { width: 236, height: 78, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  badgeTop: { color: '#D9CCFF', fontSize: 10, lineHeight: 13, letterSpacing: 1, fontWeight: fontWeight.bold },
  badgeText: { fontSize: fontSize.lg, lineHeight: 26, fontWeight: fontWeight.black },
  says: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  coachName: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  question: { color: colors.text, fontSize: fontSize.md, lineHeight: 26, fontWeight: fontWeight.bold, textAlign: 'left' },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1.5, borderRadius: 8, padding: spacing.md, minHeight: 64 },
  letter: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontSize: fontSize.md, lineHeight: 24, fontWeight: fontWeight.black },
  optionBody: { flex: 1, gap: 4, alignItems: 'flex-start' },
  optionText: { color: colors.text, fontSize: fontSize.sm, lineHeight: 22, fontWeight: fontWeight.bold, textAlign: 'left' },
  tag: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  tagText: { fontSize: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 11, height: 11, borderRadius: 6 },
  pressed: { opacity: 0.85 },
  verdict: { fontSize: fontSize.lg, lineHeight: 30, fontWeight: fontWeight.black, textAlign: 'left' },
  note: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  prizes: { flexDirection: 'row', gap: spacing.sm },
  prize: { borderWidth: 1, borderColor: tactical.goldEdge, backgroundColor: colors.goldMuted, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: 4 },
  prizeXp: { borderColor: '#7C3AED', backgroundColor: 'rgba(124,58,237,0.2)' },
  prizeText: { color: '#D9CCFF', fontSize: fontSize.md, fontWeight: fontWeight.bold },
  card: { padding: spacing.lg, gap: spacing.md },
});
