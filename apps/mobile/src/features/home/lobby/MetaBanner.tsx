import type { Hero } from '@abouelela/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';

import { heroPopArt } from '@/assets/uiArt';
import { Text } from '@/components/ui/AppText';
import { HeroArtwork } from '@/components/ui/HeroArtwork';
import { useFeaturedHeroes, useHeroesByIds } from '@/db';
import { winBar } from '@/domain/home/lobby';
import { metaPicks, percent } from '@/domain/official/meta';
import { useOfficialStatsBoard } from '@/features/hero/officialHooks';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { keepLtr } from '@/lib/bidi';
import { edges } from '@/lib/rtl';
import { getCachedRemoteMedia } from '@/services/hybridMedia';
import { colors, fontWeight, gradients, lobby, spacing, tactical } from '@/theme';

import { PosterFrame } from './NeonFrame';

const HEIGHT = 136;
const ART = 54;

/** The three strongest heroes of the week with their official win rates; offline, our stored meta heroes without numbers. */
export function MetaBanner() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const board = useOfficialStatsBoard(101, 7);
  const picks = useMemo(() => metaPicks(board.data ?? [], 3), [board.data]);
  const found = useHeroesByIds(useMemo(() => picks.map((p) => p.slug), [picks]));
  const stored = useFeaturedHeroes(3);
  const rows = picks.flatMap((p) => {
    const hero = found.data?.find((h) => h.id === p.slug);
    return hero ? [{ hero, winRate: p.winRate as number | null }] : [];
  });
  const shown = rows.length ? rows : (stored.data ?? []).map((hero) => ({ hero, winRate: null }));
  const title = isAr ? `أبطال الميتا ${keepLtr('S+')}` : 'S+ meta heroes';
  return (
    <Pressable onPress={() => router.push('/meta' as Href)} accessibilityRole="button" accessibilityLabel={`${title}: ${shown.map((x) => l(x.hero.name)).join(isAr ? '، ' : ', ')}`} style={({ pressed }) => [styles.outer, pressed && styles.pressed]}>
      <PosterFrame style={styles.box}>
        <LinearGradient colors={['#2A1B57', '#120E26', colors.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.padStart} />
        <View style={styles.side}>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
          {shown.map(({ hero, winRate }) => (
            <View key={hero.id} style={styles.line}>
              <Text style={styles.name} numberOfLines={1}>{l(hero.name)}</Text>
              {winRate === null ? null : (
                <>
                  <View style={styles.track}>
                    <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.bar, { width: `${winBar(winRate) * 100}%` }]} />
                  </View>
                  <Text numeric style={styles.rate}>{percent(winRate)}</Text>
                </>
              )}
            </View>
          ))}
          <Text style={styles.source} numberOfLines={1}>
            {rows.length ? (isAr ? 'نسبة الفوز الرسمية، آخر 7 أيام' : 'Official win rate, last 7 days') : isAr ? 'النسب بتظهر لما يبقى فيه نت' : 'Win rates appear when online'}
          </Text>
        </View>
        <View style={styles.padEnd} />
        <View style={styles.arts}>
          {shown.map(({ hero }) => (
            <Art key={hero.id} hero={hero} />
          ))}
          <LinearGradient colors={['rgba(18,14,38,0)', 'rgba(9,9,15,0.75)']} style={styles.artShade} />
        </View>
        <Crest />
      </PosterFrame>
    </Pressable>
  );
}

/** Cut-out art when we have it, then the hosted banner, then the drawn portrait. */
function Art({ hero }: { hero: Hero }) {
  const uri = getCachedRemoteMedia(`hero_banner:${hero.id}`)?.cdnUrl;
  const [failed, setFailed] = useState(false);
  const pop = heroPopArt[hero.id];
  const source = pop ?? (uri && !failed ? { uri } : null);
  return (
    <View style={styles.art}>
      {source ? (
        <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={150} onError={() => setFailed(true)} accessible={false} />
      ) : (
        <View style={styles.face}><HeroArtwork hero={hero} width={ART - 6} height={ART - 6} monogram={false} /></View>
      )}
    </View>
  );
}

/** Golden shield with wings: "S+ META". */
function Crest() {
  return (
    <View style={[styles.crest, edges({ end: ART * 3 - 32 })]} pointerEvents="none">
      <Svg width={64} height={58} viewBox="0 0 64 58" style={StyleSheet.absoluteFill}>
        <Path d="M14 12 L2 6 L6 20 L1 20 L8 32 L4 33 L14 44 Z M50 12 L62 6 L58 20 L63 20 L56 32 L60 33 L50 44 Z" fill={colors.gold} stroke={lobby.ink} strokeWidth={1} />
        <Polygon points="12,4 52,4 52,38 32,56 12,38" fill="#3A2A0A" stroke={tactical.goldBright} strokeWidth={2.5} />
      </Svg>
      <Text numeric style={styles.crestBig}>S+</Text>
      <Text numeric style={styles.crestSmall}>META</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { marginHorizontal: spacing.md },
  pressed: { opacity: 0.88 },
  box: { height: HEIGHT, flexDirection: 'row' },
  side: { flex: 1, justifyContent: 'center', gap: 3 },
  padStart: { width: 16 },
  // Half of the crest lies over this gap.
  padEnd: { width: 36 },
  title: { color: tactical.goldBright, fontSize: 17, fontWeight: fontWeight.black, textAlign: 'left' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { width: 44, color: colors.text, fontSize: 11, fontWeight: fontWeight.bold, textAlign: 'left' },
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(148,163,184,0.25)', overflow: 'hidden' },
  bar: { height: 5, borderRadius: 3 },
  rate: { width: 36, color: tactical.goldBright, fontSize: 12, fontWeight: fontWeight.black, textAlign: 'right' },
  source: { color: colors.textSecondary, fontSize: 10, textAlign: 'left' },
  arts: { width: ART * 3, flexDirection: 'row' },
  art: { width: ART, height: HEIGHT, overflow: 'hidden', borderStartWidth: 1, borderColor: lobby.edge },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  artShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 50 },
  crest: { position: 'absolute', top: 36, width: 64, height: 58, alignItems: 'center', paddingTop: 3 },
  crestBig: { color: tactical.goldBright, fontSize: 21, lineHeight: 26, fontWeight: fontWeight.black },
  crestSmall: { color: tactical.goldBright, fontSize: 11, lineHeight: 13, fontWeight: fontWeight.black },
});
