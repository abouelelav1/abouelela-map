import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { memo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { homeLobbyArt } from '@/assets/uiArt';
import { useLoop, useMotionAllowed } from '@/components/avatar/motion';
import { Text } from '@/components/ui/AppText';
import { sectionOf, type SectionKey } from '@/domain/navigation/sections';
import { useArcadeStatus } from '@/features/arcade/hooks';
import { useLiveStreams } from '@/features/community/hooks';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontWeight, gradients, lobby, spacing, tactical } from '@/theme';

import { PosterFrame } from './NeonFrame';

/** The three places a player goes every day, as posters. The coach is the big golden one. */
export function ModeCarousel() {
  const isAr = useLocale().locale === 'ar';
  const { width } = useWindowDimensions();
  const base = Math.min(width, 520);
  // The most Coins one game of the arena pays in a day, as the admin set it.
  const games = Object.values(useArcadeStatus().data?.games ?? {});
  const coins = games.find((g) => g?.slug === 'shadow')?.coinsMax || 50;
  const live = useLiveStreams().items.length > 0;
  const Arrow = isAr ? ArrowLeft : ArrowRight;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Poster name="coach" title={isAr ? 'المدرب الذكي AI' : 'AI coach'} art={homeLobbyArt.coach} width={Math.round(base * 0.44)} featured>
        <LinearGradient colors={gradients.forgedGold} style={styles.start}>
          <Text style={styles.startText}>{isAr ? 'ابدأ' : 'Start'}</Text>
          <Arrow size={18} color={lobby.ink} strokeWidth={3} />
        </LinearGradient>
      </Poster>
      <Poster name="arcade" title={isAr ? 'ساحة الألعاب' : 'Games arena'} art={homeLobbyArt.arcade} width={Math.round(base * 0.36)}>
        <View style={[styles.badge, styles.coinBadge]}>
          <Text style={styles.coinText}>{isAr ? `+${coins} كوين` : `+${coins} Coins`}</Text>
        </View>
      </Poster>
      <Poster name="community" title={isAr ? 'المجتمع' : 'Community'} art={homeLobbyArt.community} width={Math.round(base * 0.36)}>
        {live ? (
          <LiveBadge label={isAr ? 'مباشر' : 'LIVE'} />
        ) : (
          <View style={[styles.badge, styles.quietBadge]}>
            <Text style={styles.quietText} numberOfLines={1}>{isAr ? 'كوميكس وشروحات' : 'Comics and guides'}</Text>
          </View>
        )}
      </Poster>
    </ScrollView>
  );
}

const Poster = memo(function Poster({ name, title, art, width, featured = false, children }: { name: SectionKey; title: string; art: number; width: number; featured?: boolean; children: ReactNode }) {
  return (
    <Pressable onPress={() => router.push(sectionOf(name)!.href as Href)} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => pressed && styles.pressed}>
      <PosterFrame tone={featured ? 'gold' : 'violet'} cut={featured ? 18 : 14} style={{ width, height: Math.round((width * 4) / 3) }}>
        <Image source={art} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
        <LinearGradient colors={['rgba(9,9,15,0.85)', 'rgba(9,9,15,0)']} style={[styles.shade, styles.top]} />
        <LinearGradient colors={['rgba(9,9,15,0)', 'rgba(9,9,15,0.88)']} style={[styles.shade, styles.bottom]} />
        <Text style={[styles.title, { fontSize: Math.round(Math.min(featured ? 19 : 16, width * 0.115)) }]} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
        <View style={styles.foot}>{children}</View>
      </PosterFrame>
    </Pressable>
  );
});

/** Shown only while someone is really live. */
function LiveBadge({ label }: { label: string }) {
  const beat = useLoop(800, useMotionAllowed(), true);
  const dot = useAnimatedStyle(() => ({ opacity: 1 - beat.value * 0.7 }));
  const box = useAnimatedStyle(() => ({ transform: [{ scale: 1 + beat.value * 0.05 }] }));
  return (
    <Animated.View style={[styles.badge, styles.liveBadge, box]}>
      <Text style={styles.liveText}>{label}</Text>
      <Animated.View style={[styles.dot, dot]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  shade: { position: 'absolute', left: 0, right: 0, height: '36%' },
  top: { top: 0 },
  bottom: { bottom: 0 },
  title: { position: 'absolute', top: 10, left: 12, right: 12, color: tactical.goldBright, fontWeight: fontWeight.black, textAlign: 'center' },
  foot: { position: 'absolute', left: 12, right: 12, bottom: 12, alignItems: 'center' },
  start: { alignSelf: 'stretch', marginHorizontal: 10, height: 40, borderRadius: 6, borderWidth: 1.5, borderColor: tactical.goldBright, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  startText: { color: lobby.ink, fontSize: 16, fontWeight: fontWeight.black },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 5, borderWidth: 1 },
  coinBadge: { backgroundColor: 'rgba(58,40,8,0.92)', borderColor: tactical.goldEdge },
  coinText: { color: tactical.goldBright, fontSize: 13, fontWeight: fontWeight.black },
  quietBadge: { paddingHorizontal: 6, backgroundColor: 'rgba(30,22,60,0.92)', borderColor: lobby.edge },
  quietText: { color: colors.text, fontSize: 11, fontWeight: fontWeight.bold },
  liveBadge: { backgroundColor: '#B91C1C', borderColor: '#F87171' },
  liveText: { color: colors.text, fontSize: 13, fontWeight: fontWeight.black },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
});
