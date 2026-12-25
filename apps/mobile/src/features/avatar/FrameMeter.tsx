import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

/** Frames per second on this phone, once a second, with the slowest second so far. Scroll while it runs. */
export function FrameMeter() {
  const { t } = useTranslation();
  const frames = useSharedValue(0);
  const [rate, setRate] = useState<{ now: number; low: number } | null>(null);
  useFrameCallback(() => {
    frames.value += 1;
  });
  useEffect(() => {
    let last = frames.value;
    let at = Date.now();
    let warm = 0;
    const timer = setInterval(() => {
      const count = frames.value;
      const time = Date.now();
      const now = Math.round(((count - last) * 1000) / Math.max(1, time - at));
      last = count;
      at = time;
      warm += 1;
      // The first second is the panel opening, not the phone.
      if (warm > 1) setRate((r) => ({ now, low: r ? Math.min(r.low, now) : now }));
    }, 1000);
    return () => clearInterval(timer);
  }, [frames]);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{t('cosmetics.studio.live.fps')}</Text>
      <Text numeric style={styles.value}>{rate ? `${rate.now} FPS` : '…'}</Text>
      <Text style={styles.label}>{t('cosmetics.studio.live.low')}</Text>
      <Text numeric style={styles.value}>{rate ? String(rate.low) : '…'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderWidth: 1, borderColor: tactical.steel, borderRadius: 4 },
  label: { color: colors.textSecondary, fontSize: fontSize.sm },
  value: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.black },
});
