import { formatCount, PLATFORM_LABELS, type LiveStream } from '@abouelela/shared';
import { Image } from 'expo-image';
import { ExternalLink, Radio, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { SectionHeader, SkeletonBlock } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { initialsOf } from '@/domain/account/avatar';
import { freshViewers } from '@/domain/community/rules';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { openStream } from './actions';
import type { useLiveStreams } from './hooks';
import { SampleTag } from './parts';

type Streams = ReturnType<typeof useLiveStreams>;

/** Creator picture with a red ring that sends out a slow pulse. */
function LiveRing({ stream, size }: { stream: LiveStream; size: number }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (reduce) return;
    v.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, v]);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - v.value), transform: [{ scale: 1 + v.value * 0.17 }] }));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={{ width: size + 12, height: size + 16, alignItems: 'center', paddingTop: 6 }}>
      {reduce ? null : <Animated.View style={[styles.pulse, round, pulse]} pointerEvents="none" />}
      <View style={[styles.ring, round]}>
        <View style={styles.face}>
          {stream.avatarUrl && !failed ? (
            <Image source={{ uri: stream.avatarUrl }} style={styles.fill} contentFit="cover" onError={() => setFailed(true)} accessible={false} />
          ) : (
            <Text style={[styles.initials, { fontSize: size * 0.28 }]}>{initialsOf(stream.creatorName) || '?'}</Text>
          )}
        </View>
      </View>
      <View style={styles.live}>
        <Text numeric style={styles.liveText}>
          LIVE
        </Text>
      </View>
    </View>
  );
}

function Viewers({ stream }: { stream: LiveStream }) {
  const [now] = useState(() => Date.now());
  const viewers = freshViewers(stream, now);
  return viewers === null ? (
    <Text numeric style={styles.meta} numberOfLines={1}>
      {PLATFORM_LABELS[stream.platform]}
    </Text>
  ) : (
    <View style={styles.viewers}>
      <Users size={12} color={colors.textSecondary} />
      <Text numeric style={styles.meta}>
        {formatCount(viewers)}
      </Text>
    </View>
  );
}

const labelOf = (s: LiveStream, isAr: boolean) => (isAr ? `${s.creatorName}، لايف على ${PLATFORM_LABELS[s.platform]}` : `${s.creatorName}, live on ${PLATFORM_LABELS[s.platform]}`);

export function LiveStrip({ streams, onAll }: { streams: Streams; onAll: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { items, sample, query } = streams;
  return (
    <View style={styles.section}>
      <View style={styles.pad}>
        <SectionHeader accent={tactical.live} title={isAr ? 'بث مباشر الآن' : 'Live now'} actionLabel={items.length ? (isAr ? 'عرض الكل' : 'See all') : undefined} onAction={onAll} />
        {sample ? <View style={styles.tagRow}><SampleTag /></View> : null}
      </View>
      {query.isLoading ? (
        <View style={[styles.strip, styles.skeletons]}>
          {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} width={76} height={76} rounded={38} />)}
        </View>
      ) : items.length === 0 ? (
        <Text style={styles.empty}>
          {query.isError ? (isAr ? 'معرفناش نجيب اللايفات. اسحب لتحت وجرّب تاني.' : 'Could not load live streams. Pull down to retry.') : isAr ? 'مفيش حد لايف دلوقتي.' : 'Nobody is live right now.'}
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {items.slice(0, 15).map((s) => (
            <Pressable key={s.id} onPress={() => openStream(s, isAr)} accessibilityRole="link" accessibilityLabel={labelOf(s, isAr)} style={({ pressed }) => [styles.creator, pressed && styles.pressed]}>
              <LiveRing stream={s} size={74} />
              <Text style={styles.name} numberOfLines={1}>
                {s.creatorName}
              </Text>
              <Viewers stream={s} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

/** One creator per row, for the Live tab. */
export function LiveRow({ stream, sample }: { stream: LiveStream; sample: boolean }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  return (
    <Pressable onPress={() => openStream(stream, isAr)} accessibilityRole="link" accessibilityLabel={labelOf(stream, isAr)} style={({ pressed }) => pressed && styles.pressed}>
      <ChamferBox style={styles.row}>
        <LiveRing stream={stream} size={60} />
        <View style={styles.rowText}>
          <Text style={styles.rowName} numberOfLines={1}>
            {stream.creatorName}
          </Text>
          {stream.title ? <Text style={styles.rowTitle} numberOfLines={2}>{stream.title}</Text> : null}
          <View style={styles.rowMeta}>
            <Radio size={13} color={tactical.live} />
            <Viewers stream={stream} />
            {sample ? <SampleTag /> : null}
          </View>
        </View>
        <ExternalLink size={18} color={colors.goldHighlight} />
      </ChamferBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  pad: { paddingHorizontal: spacing.lg, gap: spacing.xs },
  tagRow: { flexDirection: 'row' },
  strip: { paddingHorizontal: spacing.md, gap: spacing.sm },
  skeletons: { flexDirection: 'row', gap: spacing.lg },
  creator: { width: 92, alignItems: 'center', gap: 2 },
  pressed: { opacity: 0.8 },
  pulse: { position: 'absolute', top: 6, borderWidth: 3, borderColor: tactical.live },
  ring: { borderWidth: 3, borderColor: tactical.live, padding: 3, backgroundColor: colors.background },
  face: { flex: 1, borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  fill: { width: '100%', height: '100%' },
  initials: { color: colors.text, fontWeight: fontWeight.black },
  live: { position: 'absolute', bottom: 0, backgroundColor: '#DC2626', borderRadius: 5, paddingHorizontal: 8, borderWidth: 1.5, borderColor: colors.background },
  liveText: { color: colors.text, fontSize: 12, lineHeight: 17, fontWeight: fontWeight.bold },
  name: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'center' },
  viewers: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { color: colors.textSecondary, fontSize: 12 },
  empty: { color: colors.textSecondary, fontSize: fontSize.sm, paddingHorizontal: spacing.lg, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowText: { flex: 1, gap: 2 },
  rowName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  rowTitle: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
