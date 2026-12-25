import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Flame, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { ARCADE_ERRORS, type ArcadeStatus, type Prize } from '@/domain/arcade/rules';
import { levelFromXp } from '@/domain/cosmetics/catalog';
import { useWallet } from '@/features/cosmetics/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { showDialog } from '@/lib/dialog';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { ArenaIcon } from './art';
import { errorCode, useOpenChest } from './hooks';
import { PrizeModal } from './PrizeModal';

/** Coins, level with the daily streak, and the daily chest. */
export function RewardsHeader({ status }: { status: ArcadeStatus | undefined }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const wallet = useWallet();
  const chest = useOpenChest();
  const [prize, setPrize] = useState<Prize | null>(null);

  if (!ready) return <SkeletonBlock height={150} rounded={6} />;
  if (!userId) {
    return (
      <TacticalFrame contentStyle={styles.guest}>
        <ArenaIcon name="chest" size={62} />
        <View style={styles.flex}>
          <Text style={styles.guestTitle}>{isAr ? 'العب واكسب كوينز و XP' : 'Play and earn Coins and XP'}</Text>
          <Text style={styles.small}>{isAr ? 'من غير حساب تقدر تتمرن، بس الجوايز محتاجة حساب.' : 'You can practise as a guest. Prizes need an account.'}</Text>
          <GradientButton label={isAr ? 'سجّل دخول' : 'Sign in'} variant="gold" onPress={() => router.push('/auth/login')} style={styles.guestButton} />
        </View>
      </TacticalFrame>
    );
  }

  const xp = wallet.data?.xpBalance ?? null;
  const { level, progress } = levelFromXp(xp ?? 0);
  const need = status?.roundsNeeded ?? 5;
  const done = Math.min(need, status?.rounds ?? 0);
  const opened = status?.chestOpened ?? false;
  const canOpen = Boolean(status) && !opened && done >= need;
  const onChest = () => {
    if (canOpen) chest.mutate(undefined, { onSuccess: setPrize, onError: (e) => showDialog(isAr ? 'الصندوق' : 'Chest', ARCADE_ERRORS[errorCode(e)][locale]) });
    else if (status) showDialog(isAr ? 'الصندوق اليومي' : 'Daily chest', opened ? (isAr ? 'فتحته النهارده. الصندوق الجديد بكرة.' : 'You opened it today. A new one comes tomorrow.') : isAr ? `العب ${need} جولات في اليوم وهيفتح. جواه من 40 لـ 80 كوين، ومرة من كل 20 قطعة نادرة لبروفايلك.` : `Play ${need} rounds in a day to open it. It holds 40 to 80 Coins, and one time in 20 a rare profile piece.`);
  };

  return (
    <TacticalFrame contentStyle={styles.row}>
      <View style={styles.cell}>
        <Text style={styles.label}>{isAr ? 'رصيد الكوينز' : 'Coins'}</Text>
        <ArenaIcon name="coin" size={38} />
        <Text numeric style={styles.coins} numberOfLines={1} adjustsFontSizeToFit>{wallet.data ? wallet.data.coinsBalance.toLocaleString('en-US') : '—'}</Text>
        <Pressable onPress={() => router.push('/missions')} hitSlop={8} accessibilityRole="link" accessibilityLabel={isAr ? 'اكسب كوينز أكتر من المهام' : 'Earn more in missions'} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
          <Plus size={12} color={colors.goldHighlight} strokeWidth={3} />
          <Text style={styles.moreText}>{isAr ? 'المهام' : 'Missions'}</Text>
        </Pressable>
      </View>
      <View style={styles.line} />
      <View style={[styles.cell, styles.wide]}>
        <Text style={styles.label}>{isAr ? `مستوى ${level}` : `Level ${level}`}</Text>
        <Text numeric style={styles.value}>{xp === null ? '—' : `${xp % 500} / 500 XP`}</Text>
        <View style={styles.track}>
          <LinearGradient colors={['#7C3AED', '#C4A1FF', '#FBBF24']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(4, progress * 100)}%` }]} />
        </View>
        <View style={styles.streak}>
          <Flame size={14} color={colors.goldHighlight} fill={colors.gold} />
          <Text style={styles.small} numberOfLines={1}>{isAr ? `سلسلة ${status?.streak ?? 0} يوم` : `${status?.streak ?? 0}-day streak`}</Text>
        </View>
        <Text style={styles.bonus} numberOfLines={1}>
          {status?.xpBonus ? (isAr ? `زيادة ${status.xpBonus}% XP` : `+${status.xpBonus}% XP`) : isAr ? '3 أيام = زيادة 10%' : '3 days = +10%'}
        </Text>
      </View>
      <View style={styles.line} />
      <Pressable onPress={onChest} disabled={chest.isPending} accessibilityRole="button" accessibilityLabel={isAr ? `الصندوق اليومي، ${done} من ${need} جولات` : `Daily chest, ${done} of ${need} rounds`} style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
        <Text style={styles.label}>{isAr ? 'الصندوق اليومي' : 'Daily chest'}</Text>
        {chest.isPending ? <ActivityIndicator color={colors.goldHighlight} style={styles.chestBusy} /> : <ArenaIcon name={opened ? 'chestOpen' : 'chest'} size={46} />}
        <View style={styles.dots}>{Array.from({ length: need }, (_, i) => <View key={i} style={[styles.dot, i < done && styles.dotOn]} />)}</View>
        <Text style={[styles.small, canOpen && styles.open]} numberOfLines={1}>{opened ? (isAr ? 'اتفتح' : 'Opened') : canOpen ? (isAr ? 'افتح الصندوق' : 'Open it') : isAr ? `${done} من ${need}` : `${done} of ${need}`}</Text>
      </Pressable>
      <PrizeModal prize={prize} chest onClose={() => setPrize(null)} />
    </TacticalFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xs },
  guest: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  guestTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  guestButton: { marginTop: spacing.xs },
  row: { flexDirection: 'row', paddingVertical: spacing.lg, paddingHorizontal: spacing.sm },
  cell: { flex: 1, alignItems: 'center', gap: spacing.xs },
  wide: { flex: 1.35, paddingHorizontal: spacing.xs },
  line: { width: 1, backgroundColor: colors.border },
  label: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'center' },
  coins: { color: tactical.goldBright, fontSize: 22, lineHeight: 28, fontWeight: fontWeight.black },
  value: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  more: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: tactical.goldEdge, backgroundColor: colors.goldMuted },
  moreText: { color: colors.goldHighlight, fontSize: 12, fontWeight: fontWeight.bold },
  track: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: tactical.gunmetalDeep, borderWidth: 1, borderColor: tactical.steel, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  small: { color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
  bonus: { color: colors.goldHighlight, fontSize: 12, fontWeight: fontWeight.bold },
  open: { color: colors.goldHighlight, fontWeight: fontWeight.black },
  chestBusy: { height: 46 },
  dots: { flexDirection: 'row', gap: 4, height: 12, alignItems: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: tactical.steelLight },
  dotOn: { backgroundColor: colors.goldHighlight, borderColor: tactical.goldBright },
  pressed: { opacity: 0.8 },
});
