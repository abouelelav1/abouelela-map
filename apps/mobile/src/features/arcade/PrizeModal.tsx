import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import type { Prize } from '@/domain/arcade/rules';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { ArenaIcon } from './art';

/** Shows a prize the server has already paid. */
export function PrizeModal({ prize, chest, onClose }: { prize: Prize | null; chest?: boolean; onClose: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const reduce = useReducedMotion();
  useEffect(() => {
    if (prize && Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [prize]);
  if (!prize) return null;
  const piece = prize.kind === 'piece';
  const title = piece ? (prize.name?.[locale] ?? '') : prize.kind === 'coins' ? (isAr ? `${prize.amount} كوين` : `${prize.amount} Coins`) : `${prize.amount} XP`;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View entering={reduce ? FadeIn : ZoomIn.springify().damping(14)} style={styles.wrap}>
          <ChamferBox corners={tactical.goldBright} cut={16} style={styles.box}>
            {chest ? <ArenaIcon name="chestOpen" size={96} /> : null}
            <ArenaIcon name={piece ? 'gem' : prize.kind === 'coins' ? 'coin' : 'xp'} size={chest ? 56 : 92} />
            <Text style={styles.small}>{piece ? (isAr ? 'قطعة نادرة لبروفايلك!' : 'A rare piece for your profile!') : isAr ? 'مبروك! كسبت' : 'You won'}</Text>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <Text style={styles.small}>{piece ? (isAr ? 'هتلاقيها في متجر الستايل، جاهزة تلبسها.' : 'It is in the style shop, ready to wear.') : isAr ? 'اتضافت لرصيدك.' : 'Added to your balance.'}</Text>
            {piece ? <GradientButton label={isAr ? 'البسها دلوقتي' : 'Wear it now'} variant="gold" onPress={() => { onClose(); router.push('/cosmetics'); }} style={styles.button} /> : null}
            <GradientButton label={isAr ? 'تمام' : 'Great'} variant={piece ? 'ghost' : 'gold'} onPress={onClose} style={styles.button} />
          </ChamferBox>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.overlay },
  wrap: { width: '100%', maxWidth: 380 },
  box: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  small: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'center' },
  title: { color: colors.goldHighlight, fontSize: fontSize.display, lineHeight: 44, fontWeight: fontWeight.black, textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
