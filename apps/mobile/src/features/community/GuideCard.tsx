import { formatDuration, youtubeSearchUrl, youtubeThumbUrl, type Hero, type YouTubeGuide } from '@abouelela/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorState, HeroAvatar, SkeletonCard } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isSample } from '@/services/community/samples';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { openGuide, openLink } from './actions';
import { useYoutubeGuides } from './hooks';
import { GoldTag, PlayMark, SampleTag } from './parts';

/** A YouTube video: picture, length, hero and patch. Tapping it plays in YouTube. */
export function GuideCard({ guide, hero, patch, linkHero = true }: { guide: YouTubeGuide; hero?: Hero; patch: string | null; linkHero?: boolean }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const [broken, setBroken] = useState(false);
  const patchText = guide.patch ? (guide.patch === patch ? (isAr ? `الباتش الحالي ${guide.patch}` : `Current patch ${guide.patch}`) : isAr ? `باتش ${guide.patch}` : `Patch ${guide.patch}`) : null;
  return (
    <ChamferBox cut={12} style={styles.card}>
      <Pressable onPress={() => openGuide(guide, isAr)} accessibilityRole="link" accessibilityLabel={isAr ? `شغّل على يوتيوب: ${guide.title}` : `Play on YouTube: ${guide.title}`} style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}>
        {broken ? null : <Image source={{ uri: youtubeThumbUrl(guide.videoId) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} onError={() => setBroken(true)} accessible={false} />}
        <LinearGradient colors={['rgba(9,9,15,0.45)', 'rgba(9,9,15,0.05)', 'rgba(9,9,15,0.55)']} style={StyleSheet.absoluteFill} />
        <PlayMark width={66} />
        <View style={styles.tags}>
          {patchText ? <View style={styles.dark}><GoldTag>{patchText}</GoldTag></View> : null}
          {isSample(guide.id) ? <View style={styles.dark}><SampleTag /></View> : null}
        </View>
        {guide.durationSeconds ? (
          <View style={styles.time}>
            <Text numeric style={styles.timeText}>
              {formatDuration(guide.durationSeconds)}
            </Text>
          </View>
        ) : null}
      </Pressable>
      <View style={styles.info}>
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={2}>
            {guide.title}
          </Text>
          <Text style={styles.channel} numberOfLines={1}>
            {guide.channelName}
          </Text>
        </View>
        {hero && linkHero ? (
          <Pressable onPress={() => router.push({ pathname: '/hero/[id]', params: { id: hero.id } })} accessibilityRole="link" accessibilityLabel={l(hero.name)} hitSlop={6} style={styles.hero}>
            <HeroAvatar hero={hero} size={40} glow={false} />
            <Text style={styles.heroName} numberOfLines={1}>
              {l(hero.name)}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </ChamferBox>
  );
}

/** Every video of one hero, for the hero's own page. Without any, it offers a YouTube search. */
export function HeroVideosTab({ hero }: { hero: Hero }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { query, items, patch } = useYoutubeGuides();
  const mine = items.filter((g) => g.heroId === hero.id);
  const search = youtubeSearchUrl(isAr ? `شرح ${hero.name.ar} ${hero.name.en} موبايل ليجند` : `${hero.name.en} guide Mobile Legends`);
  if (query.isLoading) return <SkeletonCard variant="detail" />;
  return (
    <View style={styles.stack}>
      {query.isError && !query.data ? <ErrorState onRetry={() => void query.refetch()} /> : null}
      {mine.map((g) => <GuideCard key={g.id} guide={g} patch={patch} linkHero={false} />)}
      <ChamferBox style={styles.more}>
        <Text style={styles.title}>
          {mine.length ? (isAr ? 'عايز شروحات تانية؟' : 'Want more videos?') : isAr ? `لسه ماضفناش شروحات فيديو لـ${hero.name.ar}` : `We have not added ${hero.name.en} videos yet`}
        </Text>
        <GradientButton label={isAr ? `دوّر على شروحات ${hero.name.ar} في يوتيوب` : `Search YouTube for ${hero.name.en}`} variant="ghost" onPress={() => void openLink(search, isAr)} />
      </ChamferBox>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  card: { padding: 2 },
  thumb: { aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderTopLeftRadius: 10, borderTopRightRadius: 10, backgroundColor: tactical.gunmetalDeep },
  pressed: { opacity: 0.85 },
  tags: { position: 'absolute', top: spacing.sm, start: spacing.sm, flexDirection: 'row', gap: spacing.xs },
  dark: { backgroundColor: 'rgba(9,9,15,0.82)', borderRadius: 6 },
  time: { position: 'absolute', bottom: spacing.sm, end: spacing.sm, backgroundColor: 'rgba(0,0,0,0.85)', borderRadius: 5, paddingHorizontal: 7, paddingVertical: 1 },
  timeText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  info: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  channel: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  hero: { alignItems: 'center', width: 66, gap: 2 },
  heroName: { color: colors.goldHighlight, fontSize: 12, fontWeight: fontWeight.bold },
  more: { padding: spacing.lg, gap: spacing.md },
});
