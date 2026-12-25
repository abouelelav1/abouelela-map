import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react-native';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { gameAsset } from '@/assets';
import { competeArt, heroPopArt } from '@/assets/uiArt';
import { Text } from '@/components/ui/AppText';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { useFeaturedHeroes, useHeroesByIds } from '@/db';
import { LESSONS } from '@/domain/academy/lessons';
import { isPassed } from '@/domain/academy/progress';
import { HOME_TOOLS, sectionOf, type SectionKey } from '@/domain/navigation/sections';
import { metaPicks, percent } from '@/domain/official/meta';
import { homeShowcaseTournaments } from '@/domain/tournaments/rules';
import { useLessonScores } from '@/features/academy/hooks';
import { useArcadeStatus } from '@/features/arcade/hooks';
import { useCoachProgress } from '@/features/coach/hooks';
import { useLiveStreams } from '@/features/community/hooks';
import { useOfficialStatsBoard } from '@/features/hero/officialHooks';
import { useXpLeaderboard } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { SCENARIOS } from '@/repositories/coachRepository';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { useTournamentList } from './hooks';
import { SectionIcon } from './SectionTile';

/** Height of one cell; a tall tile covers two and the gap between them. */
const CELL = 112;
const TALL = CELL * 2 + spacing.md;

/** What is still waiting today, in a few words. */
function useNotes(isAr: boolean) {
  const { progress } = useCoachProgress();
  const { userId } = useAuthSession();
  const arena = useArcadeStatus().data;
  const streams = useLiveStreams();
  const scores = useLessonScores().data ?? {};
  const tx = (ar: string, en: string) => (isAr ? ar : en);
  const situations = SCENARIOS.filter((x) => (progress.maps[x.id] ?? 0) < 100).length;
  const passed = LESSONS.filter((l) => isPassed(scores, l.slug)).length;
  const chestReady = arena && !arena.chestOpened && arena.rounds >= arena.roundsNeeded;
  return {
    coach: situations ? tx(`${situations} موقف على الخريطة، واختبار لكل بطل`, `${situations} map situations and a test for every hero`) : tx('حليت كل المواقف. اختبر نفسك في بطل', 'All solved. Test yourself with a hero'),
    arcade:
      !userId || !arena ? tx('6 ألعاب بجوايز', '6 games with prizes')
      : chestReady ? tx('الصندوق جاهز يتفتح', 'Your chest is ready')
      : !arena.spun ? tx('عندك لفة مجانية', 'A free spin awaits')
      : !arena.chestOpened ? tx(`الصندوق: ${arena.rounds} من ${arena.roundsNeeded}`, `Chest: ${arena.rounds} of ${arena.roundsNeeded}`)
      : tx('خلصت جوايز النهارده', 'Prizes done for today'),
    academy: tx(`${passed} من ${LESSONS.length} درس`, `${passed} of ${LESSONS.length} lessons`),
    community: streams.items.length ? tx(`${streams.items.length} لايف دلوقتي`, `${streams.items.length} live now`) : tx('كوميكس وشروحات', 'Comics and guides'),
  };
}

const open = (name: SectionKey) => router.push(sectionOf(name)!.href as Href);

const Tile = memo(function Tile({ name, note, tall = false }: { name: SectionKey; note: string; tall?: boolean }) {
  const { locale } = useLocale();
  const title = sectionOf(name)![locale];
  return (
    <TacticalFrame cut={12} hazard={false} ornaments={tall} style={{ height: tall ? TALL : CELL }} contentStyle={tall ? styles.tall : styles.cell} onPress={() => open(name)} accessibilityLabel={`${title}, ${note}`}>
      <SectionIcon name={name} size={tall ? 84 : 44} />
      <View style={tall ? styles.tallText : styles.flex}>
        <Text style={tall ? styles.titleBig : styles.title} numberOfLines={tall ? 1 : 2}>{title}</Text>
        <Text style={styles.note} numberOfLines={tall ? 3 : 2}>{note}</Text>
      </View>
    </TacticalFrame>
  );
});

/** Eight tools in one frame instead of eight frames. */
const Tools = memo(function Tools() {
  const { locale } = useLocale();
  return (
    <TacticalFrame cut={12} hazard={false} ornaments={false} contentStyle={styles.tools}>
      {HOME_TOOLS.map((name) => (
        <Pressable key={name} onPress={() => open(name)} accessibilityRole="link" accessibilityLabel={sectionOf(name)![locale]} style={({ pressed }) => [styles.tool, pressed && styles.pressed]}>
          <SectionIcon name={name} size={36} />
          <Text style={styles.toolText} numberOfLines={1} adjustsFontSizeToFit>{sectionOf(name)![locale]}</Text>
        </Pressable>
      ))}
    </TacticalFrame>
  );
});

/** The strongest hero this week from the official numbers; without them, one of our stored meta heroes. */
function MetaTile() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const board = useOfficialStatsBoard(101, 7);
  const top = useMemo(() => metaPicks(board.data ?? [], 1)[0], [board.data]);
  const picked = useHeroesByIds(useMemo(() => (top ? [top.slug] : []), [top]));
  const featured = useFeaturedHeroes(1);
  const hero = picked.data?.[0] ?? featured.data?.[0];
  if (!hero) return <View style={{ height: TALL }} />;
  const pop = heroPopArt[hero.id];
  return (
    <TacticalFrame cut={12} hazard={false} style={{ height: TALL }} contentStyle={styles.meta} onPress={() => router.push('/meta' as Href)} accessibilityLabel={`${isAr ? 'أبطال الميتا' : 'Meta heroes'}, ${l(hero.name)}`}>
      <Image source={pop ?? gameAsset('heroes', hero.id)} style={pop ? styles.metaPop : styles.metaFace} contentFit="cover" contentPosition="top" accessible={false} />
      <LinearGradient colors={['rgba(12,13,17,0)', 'rgba(12,13,17,0.96)']} style={styles.metaShade} />
      <View style={styles.metaTag}><Text numeric style={styles.metaTagText}>META</Text></View>
      <View style={styles.metaText}>
        <Text style={styles.titleBig} numberOfLines={1}>{l(hero.name)}</Text>
        <Text style={styles.note} numberOfLines={1}>{top && picked.data?.[0] ? (isAr ? `فوز ${percent(top.winRate)} في آخر 7 أيام` : `${percent(top.winRate)} wins in 7 days`) : isAr ? 'أبطال الميتا' : 'Meta heroes'}</Text>
      </View>
    </TacticalFrame>
  );
}

/** One line for the nearest tournament. Nothing when there is none. */
function TournamentStrip() {
  const isAr = useLocale().locale === 'ar';
  const list = useTournamentList();
  // The list is refetched every minute, which is often enough for "open or not".
  const shown = useMemo(() => homeShowcaseTournaments(list.data ?? [], list.dataUpdatedAt || 0), [list.data, list.dataUpdatedAt]);
  const t = shown[0];
  if (!t) return null;
  const live = t.status === 'in_progress';
  const Chevron = isAr ? ChevronLeft : ChevronRight;
  const title = isAr ? t.title.ar : t.title.en;
  return (
    <TacticalFrame cut={12} contentStyle={styles.strip} onPress={() => router.push((shown.length > 1 ? '/tournaments' : `/tournaments/${t.id}`) as Href)} accessibilityLabel={title}>
      <Image source={competeArt.trophyArena} style={styles.trophy} contentFit="contain" accessible={false} />
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <Text style={[styles.note, { color: live ? '#FF8A8A' : colors.goldHighlight }]} numberOfLines={1}>
          {`${live ? (isAr ? 'شغالة دلوقتي' : 'Live now') : isAr ? 'التسجيل مفتوح' : 'Registration open'} · ${t.registeredCount}/${t.maxParticipants}${shown.length > 1 ? (isAr ? ` · و${shown.length - 1} كمان` : ` · ${shown.length - 1} more`) : ''}`}
        </Text>
      </View>
      <Chevron size={20} color={colors.textSecondary} />
    </TacticalFrame>
  );
}

/** The first three players in one line. Nothing until there are players. */
function LeadersStrip() {
  const isAr = useLocale().locale === 'ar';
  const top = (useXpLeaderboard().data ?? []).slice(0, 3);
  if (!top.length) return null;
  return (
    <TacticalFrame cut={12} hazard={false} ornaments={false} contentStyle={styles.strip} onPress={() => open('leaderboard')} accessibilityLabel={isAr ? 'ترتيب اللاعيبة' : 'Leaderboard'}>
      <Trophy size={24} color={colors.goldHighlight} />
      {top.map((p, i) => (
        <View key={p.playerNumber} style={styles.leader}>
          <PlayerAvatar name={p.displayName} path={p.avatarPath} size={34} ring={i === 0 ? [tactical.goldBright, colors.gold, '#B45309'] : undefined} />
          <Text style={styles.leaderName} numberOfLines={1}>{p.displayName}</Text>
        </View>
      ))}
    </TacticalFrame>
  );
}

/** Home in one mosaic: big tiles for what changes every day, one frame for the tools, thin strips for the rest. */
export function HomeBento() {
  const isAr = useLocale().locale === 'ar';
  const notes = useNotes(isAr);
  return (
    <View style={styles.wrap}>
      <TournamentStrip />
      <SectionHeader title={isAr ? 'العب واتعلم' : 'Play and learn'} actionLabel={isAr ? 'كل الأقسام' : 'All sections'} onAction={() => router.push('/explore')} />
      <View style={styles.row}>
        <View style={styles.wideCol}><Tile name="coach" note={notes.coach} tall /></View>
        <View style={styles.col}>
          <Tile name="arcade" note={notes.arcade} />
          <Tile name="academy" note={notes.academy} />
        </View>
      </View>
      <Tools />
      <View style={styles.row}>
        <View style={styles.col}>
          <Tile name="cosmetics" note={isAr ? 'سكنات وإطارات' : 'Skins and frames'} />
          <Tile name="community" note={notes.community} />
        </View>
        <View style={styles.wideCol}><MetaTile /></View>
      </View>
      <LeadersStrip />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  col: { flex: 1.12, gap: spacing.md },
  wideCol: { flex: 1 },
  flex: { flex: 1 },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm + 2 },
  tall: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', padding: spacing.md },
  tallText: { alignSelf: 'stretch', gap: 2 },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  titleBig: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  note: { color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  tool: { width: '25%', minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  toolText: { color: colors.text, fontSize: 12, fontWeight: fontWeight.bold, textAlign: 'center' },
  pressed: { opacity: 0.75 },
  meta: { flex: 1, overflow: 'hidden' },
  metaPop: { position: 'absolute', top: 8, left: 4, right: 4, bottom: 4 },
  metaFace: { position: 'absolute', top: 6, left: 6, right: 6, bottom: 60 },
  metaShade: { position: 'absolute', left: 6, right: 6, bottom: 6, height: 120 },
  metaTag: { position: 'absolute', top: 12, start: 12, paddingHorizontal: 8, borderRadius: 4, backgroundColor: tactical.goldBright },
  metaTagText: { color: '#1A1205', fontSize: 13, fontWeight: fontWeight.black },
  metaText: { position: 'absolute', start: spacing.md, end: spacing.md, bottom: spacing.md },
  strip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, minHeight: 64 },
  trophy: { width: 48, height: 48 },
  leader: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  leaderName: { flex: 1, color: colors.text, fontSize: 12, fontWeight: fontWeight.bold, textAlign: 'left' },
});
