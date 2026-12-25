import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { gameAsset } from '@/assets';
import { Text } from '@/components/ui/AppText';
import { MEMORY_PAIRS, memoryDeck, seconds, type MemoryCard } from '@/domain/arcade/rules';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import type { RoundAnswers } from '@/services/arcade/arcadeService';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { ArenaIcon } from './art';
import type { ArcadeData } from './hooks';

const HIDE_MS = 750;

export function MemoryGame({ data, onDone }: { data: ArcadeData; onDone: (answers: RoundAnswers, local: { score: number; timeMs: number }) => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const [deck] = useState(() => memoryDeck([...data.heroById.keys()], data.itemIds));
  const [open, setOpen] = useState<string[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(started);
  const finished = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  // Two different cards turn back by themselves.
  useEffect(() => {
    if (open.length < 2) return;
    const timer = setTimeout(() => setOpen([]), HIDE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  const flip = (card: MemoryCard) => {
    if (finished.current || open.length === 2 || open.includes(card.key) || found.includes(card.pair)) return;
    const first = deck.find((c) => c.key === open[0]);
    if (!first) {
      setOpen([card.key]);
      return;
    }
    const count = moves + 1;
    setMoves(count);
    if (first.pair !== card.pair) {
      setOpen([first.key, card.key]);
      return;
    }
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const all = [...found, card.pair];
    setFound(all);
    setOpen([]);
    if (all.length === MEMORY_PAIRS) {
      finished.current = true;
      const ms = Date.now() - started;
      // A short look at the full board first.
      setTimeout(() => onDone({ moves: count }, { score: ms <= 45_000 ? 100 : ms <= 60_000 ? 80 : ms <= 90_000 ? 60 : ms <= 150_000 ? 40 : 20, timeMs: ms }), 500);
    }
  };
  const nameOf = (c: MemoryCard) => {
    const n = c.kind === 'hero' ? data.heroById.get(c.id)?.name : data.itemName.get(c.id);
    return n ? l(n) : '';
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Text style={styles.stat}>{isAr ? `${seconds(now - started)} ثانية` : `${seconds(now - started)} s`}</Text>
        <Text style={styles.stat}>{isAr ? `${moves} حركة` : `${moves} moves`}</Text>
        <Text numeric style={styles.stat}>{`${found.length} / ${MEMORY_PAIRS}`}</Text>
      </View>
      <View style={styles.board}>
        {deck.map((card, i) => {
          const up = open.includes(card.key) || found.includes(card.pair);
          return (
            <View key={card.key} style={styles.slot}>
              <Card card={card} up={up} done={found.includes(card.pair)} label={up ? nameOf(card) : isAr ? `بطاقة ${i + 1}` : `Card ${i + 1}`} onPress={() => flip(card)} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Card({ card, up, done, label, onPress }: { card: MemoryCard; up: boolean; done: boolean; label: string; onPress: () => void }) {
  const reduce = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withTiming(up ? 1 : 0, { duration: reduce ? 0 : 220 });
  }, [up, reduce, turn]);
  // Each face is shown for its half of the turn, so no phone draws the back of a face.
  const front = useAnimatedStyle(() => ({ opacity: turn.value >= 0.5 ? 1 : 0, transform: [{ perspective: 600 }, { rotateY: `${(1 - turn.value) * -180}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ perspective: 600 }, { rotateY: `${turn.value * 180}deg` }] }));
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.card}>
      <Animated.View style={[styles.face, styles.back, back]}>
        <ArenaIcon name="gem" size={34} />
      </Animated.View>
      <Animated.View style={[styles.face, styles.front, done && styles.done, front]}>
        <Image source={gameAsset(card.kind === 'hero' ? 'heroes' : 'items', card.id)} style={styles.picture} contentFit="contain" accessible={false} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  board: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  slot: { width: '25%', padding: 4 },
  card: { aspectRatio: 0.82 },
  face: { ...StyleSheet.absoluteFill, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  back: { backgroundColor: '#22133F', borderColor: tactical.goldEdge },
  front: { backgroundColor: colors.surfaceAlt, borderColor: colors.primaryHover },
  done: { borderColor: colors.success, backgroundColor: '#0F2A20' },
  picture: { width: '82%', aspectRatio: 1 },
});
