import type { Hero } from '@abouelela/shared';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ErrorState, HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { useHeroesByIds } from '@/db';
import {
  OFFICIAL_RANKS,
  OFFICIAL_WINDOWS,
  formatDelta,
  formatRate,
  patchChangeFor,
  patchSummaryAr,
  skinPriceText,
  skinTier,
  groupSkins,
  type HeroSkin,
  type SkinGroup,
  type MatchupEntry,
} from '@/domain/official/stats';
import { useLocalized } from '@/hooks/useLocalized';
import { skinImageUrl } from '@/services/official/officialService';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

import { useHeroSkins, useLatestPatch, useOfficialHero, useOfficialIdMap, useOfficialStats } from './officialHooks';

/** Bilingual section title: "الاسكنز المتاحة • AVAILABLE SKINS (4)". */
export function PanelTitle({ ar, en, trailing, onPress, isAr }: { ar: string; en: string; trailing?: string; onPress?: () => void; isAr: boolean }) {
  return (
    <View style={styles.titleRow}>
      <Text style={styles.titleText} numberOfLines={1}>
        <Text style={styles.titleAr}>{ar}</Text>
        <Text style={styles.titleEn}>{`  •  ${en.toUpperCase()}${trailing ? ` ${trailing}` : ''}`}</Text>
      </Text>
      {onPress ? (
        <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button">
          <Text style={styles.more}>{isAr ? 'الكل ›' : 'All ›'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Official win / pick / ban rates with rank and window pickers. */
export function OfficialStatsCard({ hero, isAr }: { hero: Hero; isAr: boolean }) {
  const [rank, setRank] = useState<number>(() => useSettingsStore.getState().interests?.rank ?? 101);
  const [days, setDays] = useState<number>(7);
  const stats = useOfficialStats(hero.id, rank, days);
  const s = stats.data;
  return (
    <View style={styles.panel}>
      <PanelTitle ar="إحصائيات رسمية" en="Official stats" isAr={isAr} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {OFFICIAL_RANKS.map((r) => (
          <Chip key={r.id} label={isAr ? r.ar : r.en} active={rank === r.id} onPress={() => setRank(r.id)} />
        ))}
      </ScrollView>
      <View style={styles.chips}>
        {OFFICIAL_WINDOWS.map((w) => (
          <Chip key={w.days} label={isAr ? w.ar : w.en} active={days === w.days} onPress={() => setDays(w.days)} small />
        ))}
      </View>
      <View style={styles.rates}>
        <Rate label={isAr ? 'نسبة الفوز' : 'Win rate'} value={stats.isPending ? '…' : formatRate(s?.winRate)} color={colors.success} />
        <Rate label={isAr ? 'نسبة الاختيار' : 'Pick rate'} value={stats.isPending ? '…' : formatRate(s?.pickRate)} color="#60A5FA" />
        <Rate label={isAr ? 'نسبة البان' : 'Ban rate'} value={stats.isPending ? '…' : formatRate(s?.banRate)} color={colors.danger} />
      </View>
      <Text style={styles.source}>
        {isAr ? 'المصدر: mobilelegends.com (رسمي)' : 'Source: mobilelegends.com (official)'}
        {s?.syncedAt ? ` • ${new Date(s.syncedAt).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB')}` : ''}
        {stats.isError && !s ? (isAr ? ' • معرفناش نحمّل الأرقام' : ' • could not load') : !stats.isPending && !s ? (isAr ? ' • لسه مفيش داتا' : ' • no data yet') : ''}
      </Text>
    </View>
  );
}

function Rate({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.rate}>
      <Text numeric style={[styles.rateValue, { color }]}>
        {value}
      </Text>
      <Text style={styles.rateLabel}>{label}</Text>
    </View>
  );
}

function Chip({ label, active, onPress, small }: { label: string; active: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.chip, small && styles.chipSmall, active && styles.chipOn]}>
      <Text style={[styles.chipText, active && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/** What the latest patch changed for this hero (if anything). */
export function PatchChangeCard({ hero, isAr }: { hero: Hero; isAr: boolean }) {
  const patch = useLatestPatch();
  const change = patch.data ? patchChangeFor(patch.data.changes, hero.id) : null;
  if (!patch.data || !change) return null;
  const meta = {
    buff: { color: colors.success, ar: 'تقوية ↑ (Buff)', line: 'البطل اتقوّى في الباتش ده.', en: 'Buff ↑' },
    nerf: { color: colors.danger, ar: 'إضعاف ↓ (Nerf)', line: 'البطل اتضعّف في الباتش ده.', en: 'Nerf ↓' },
    adjust: { color: colors.goldHighlight, ar: 'تعديل ~ (Adjust)', line: 'اتعدّل البطل: حاجات زادت وحاجات قلّت.', en: 'Adjusted ~' },
  }[change.direction];
  return (
    <View style={[styles.panel, { borderColor: `${meta.color}66` }]}>
      <PanelTitle ar={`تعديلات باتش ${patch.data.version}`} en="Patch changes" isAr={isAr} />
      <View style={[styles.dirPill, { backgroundColor: `${meta.color}22`, borderColor: meta.color }]}>
        <Text style={[styles.dirText, { color: meta.color }]}>{isAr ? meta.ar : meta.en}</Text>
      </View>
      {isAr ? (
        <View style={styles.patchSummary}>
          <Text style={styles.patchSummaryText}>{meta.line}</Text>
          {patchSummaryAr(change.lines).map((x) => <Text key={x} style={styles.patchSummaryPart}>{x}</Text>)}
          <Text style={styles.source}>التفاصيل بالإنجليزي زي ما نزلت رسمي:</Text>
        </View>
      ) : null}
      {change.lines.slice(0, 12).map((line, i) => (
        <Text key={i} style={[styles.patchLine, /^\[/.test(line) && styles.patchHead]}>
          {line}
        </Text>
      ))}
    </View>
  );
}

/** Horizontal skin cards (Default first). */
export function SkinsStrip({ hero, isAr, onAll }: { hero: Hero; isAr: boolean; onAll: () => void }) {
  const skins = useHeroSkins(hero.id);
  const list = groupSkins(skins.data ?? []);
  if (!skins.isPending && list.length === 0) return null;
  return (
    <View style={styles.block}>
      <PanelTitle ar="الاسكنز المتاحة" en="Available skins" trailing={skins.isPending ? undefined : `(${list.length})`} onPress={onAll} isAr={isAr} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.skinRow}>
        {list.slice(0, 10).map((g) => (
          <SkinCard key={g.skin.id} skin={g.skin} recolours={g.recolours.length} isAr={isAr} />
        ))}
      </ScrollView>
    </View>
  );
}

export function SkinCard({ skin, recolours = 0, isAr, wide, onPress }: { skin: HeroSkin; recolours?: number; isAr: boolean; wide?: boolean; onPress?: () => void }) {
  const t = skinTier(skin.tier);
  const uri = skinImageUrl(skin.cardPath ?? skin.hdPath);
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.skin, wide && styles.skinWide, { borderColor: `${t.color}AA` }]} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={skin.name}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : <View style={[StyleSheet.absoluteFill, styles.skinEmpty]} />}
      <View style={styles.skinShade} />
      {skin.tier !== 'Default' ? (
        <View style={[styles.skinTier, { backgroundColor: t.color }]}>
          <Text style={styles.skinTierText}>{(isAr ? t.ar : skin.tier).toUpperCase()}</Text>
        </View>
      ) : null}
      <View style={styles.skinInfo}>
        <Text style={styles.skinName} numberOfLines={2}>
          {skin.tier === 'Default' ? (isAr ? 'الافتراضي' : 'Default') : skin.name}
        </Text>
        {skin.price ? (
          <Text numeric style={styles.skinPrice} numberOfLines={1}>
            {skinPriceText(skin.price, isAr)}
          </Text>
        ) : null}
        {recolours > 0 ? (
          <Text style={styles.skinPrice} numberOfLines={1}>
            {isAr ? `ألوان تانية: ${recolours}` : `+${recolours} recolour${recolours > 1 ? 's' : ''}`}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Official counter / teammate lists with win-rate deltas. */
export function OfficialMatchups({ hero, isAr, onOpenHero }: { hero: Hero; isAr: boolean; onOpenHero: (id: string) => void }) {
  const [rank, setRank] = useState<number>(101);
  const stats = useOfficialStats(hero.id, rank, 7);
  const s = stats.data;
  if (!stats.isPending && !s) return null;
  return (
    <View style={styles.panel}>
      <PanelTitle ar="الكاونترات الرسمية" en="Official matchups" isAr={isAr} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {OFFICIAL_RANKS.map((r) => (
          <Chip key={r.id} label={isAr ? r.ar : r.en} active={rank === r.id} onPress={() => setRank(r.id)} small />
        ))}
      </ScrollView>
      <MatchupRow title={isAr ? 'بيكسب قدام' : 'Strong against'} list={s?.countersTop ?? []} onOpenHero={onOpenHero} />
      <MatchupRow title={isAr ? 'بيخسر قدام' : 'Weak against'} list={s?.countersBottom ?? []} onOpenHero={onOpenHero} />
      <MatchupRow title={isAr ? 'أحسن زمايل' : 'Best teammates'} list={s?.teammatesTop ?? []} onOpenHero={onOpenHero} />
      <Text style={styles.source}>{isAr ? 'الرقم = فرق نسبة الفوز (آخر 7 أيام) من mobilelegends.com' : 'Number = win-rate delta (7 days), mobilelegends.com'}</Text>
    </View>
  );
}

function MatchupRow({ title, list, onOpenHero }: { title: string; list: MatchupEntry[]; onOpenHero: (id: string) => void }) {
  const ids = list.map((m) => m.slug).filter((x): x is string => Boolean(x));
  const heroes = useHeroesByIds(ids);
  const byId = new Map((heroes.data ?? []).map((h) => [h.id, h]));
  if (!list.length) return null;
  return (
    <View style={styles.block}>
      <Text style={styles.subTitle}>{title}</Text>
      <View style={styles.matchRow}>
        {list.slice(0, 5).map((m) => {
          const h = m.slug ? byId.get(m.slug) : undefined;
          return (
            <Pressable key={m.officialId} onPress={() => h && onOpenHero(h.id)} disabled={!h} style={styles.match} accessibilityRole="button">
              {h ? <HeroAvatar hero={h} size={44} glow={false} /> : <View style={styles.matchEmpty} />}
              <Text numeric style={[styles.delta, { color: m.delta >= 0 ? colors.success : colors.danger }]}>
                {formatDelta(m.delta)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Lore (official, English) + Moonton's relation notes. */
export function LoreTab({ hero, isAr, onOpenHero }: { hero: Hero; isAr: boolean; onOpenHero: (id: string) => void }) {
  const official = useOfficialHero(hero.id);
  const ids = useOfficialIdMap();
  const l = useLocalized();
  const o = official.data;
  if (official.isPending) return <Text style={styles.source}>{isAr ? 'بنحمّل…' : 'Loading…'}</Text>;
  if (official.isError && !o) return <ErrorState onRetry={() => void official.refetch()} />;
  if (!o) return <Text style={styles.source}>{isAr ? 'القصة لسه مش متاحة للبطل ده.' : 'Lore is not available yet.'}</Text>;
  const rel: { key: 'strong' | 'weak' | 'assist'; ar: string; en: string; color: string }[] = [
    { key: 'strong', ar: 'قوي ضد', en: 'Strong against', color: colors.success },
    { key: 'weak', ar: 'ضعيف ضد', en: 'Weak against', color: colors.danger },
    { key: 'assist', ar: 'بيلعب حلو مع', en: 'Works well with', color: '#60A5FA' },
  ];
  return (
    <View style={styles.stack}>
      <View style={styles.panel}>
        <PanelTitle ar={`قصة ${l(hero.name)}`} en="Hero lore" isAr={isAr} />
        <Text style={styles.lore}>{o.lore ?? (isAr ? 'مفيش قصة منشورة.' : 'No lore published.')}</Text>
        {isAr && o.lore ? <Text style={styles.source}>القصة بالإنجليزي من الموقع الرسمي — الترجمة جاية.</Text> : null}
      </View>
      {rel.map((r) => {
        const v = o.relations[r.key];
        if (!v) return null;
        return (
          <View key={r.key} style={[styles.panel, { borderColor: `${r.color}55` }]}>
            <Text style={[styles.subTitle, { color: r.color }]}>{isAr ? r.ar : r.en}</Text>
            <RelationHeroes ids={v.officialIds.map((n) => ids.data?.[n]).filter((x): x is string => Boolean(x))} onOpenHero={onOpenHero} />
            {v.description ? <Text style={styles.lore}>{v.description}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

function RelationHeroes({ ids, onOpenHero }: { ids: string[]; onOpenHero: (id: string) => void }) {
  const heroes = useHeroesByIds(ids);
  return (
    <View style={styles.matchRow}>
      {(heroes.data ?? []).map((h) => (
        <Pressable key={h.id} onPress={() => onOpenHero(h.id)} accessibilityRole="button">
          <HeroAvatar hero={h} size={44} glow={false} />
        </Pressable>
      ))}
    </View>
  );
}

/** Full skin gallery. */
export function SkinsTab({ hero, isAr }: { hero: Hero; isAr: boolean }) {
  const skins = useHeroSkins(hero.id);
  const [open, setOpen] = useState<SkinGroup | null>(null);
  const list = groupSkins(skins.data ?? []);
  if (skins.isPending) return <Text style={styles.source}>{isAr ? 'بنحمّل…' : 'Loading…'}</Text>;
  if (skins.isError && !skins.data) return <ErrorState onRetry={() => void skins.refetch()} />;
  if (!list.length) return <Text style={styles.source}>{isAr ? 'الاسكنز لسه بتترفع.' : 'Skins are still being uploaded.'}</Text>;
  return (
    <View style={styles.stack}>
      {open ? (
        <Pressable onPress={() => setOpen(null)} style={styles.preview} accessibilityRole="button">
          <Image source={{ uri: skinImageUrl(open.skin.hdPath ?? open.skin.cardPath) ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
          <View style={styles.previewInfo}>
            <Text style={styles.previewName}>{open.skin.name}</Text>
            <Text style={[styles.previewTier, { color: skinTier(open.skin.tier).color }]}>{isAr ? skinTier(open.skin.tier).ar : open.skin.tier}</Text>
            {open.recolours.length ? (
              <Text style={[styles.previewTier, { color: colors.textSecondary }]}>
                {isAr ? 'بألوان تانية: ' : 'Recolours: '}
                {open.recolours.map((r) => r.name).join(isAr ? '، ' : ', ')}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ) : null}
      <View style={styles.grid}>
        {list.map((g) => (
          <SkinCard key={g.skin.id} skin={g.skin} recolours={g.recolours.length} isAr={isAr} wide onPress={() => setOpen(g)} />
        ))}
      </View>
      <Text style={styles.source}>{isAr ? 'الصور ملك Moonton — التطبيق مستقل وغير رسمي.' : 'Artwork © Moonton — independent, unofficial app.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  block: { gap: spacing.sm },
  panel: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  titleText: { flex: 1, textAlign: 'left' },
  titleAr: { color: colors.text, fontSize: fontSize.md, fontFamily: fontFamilyFor('cairo', '800') },
  titleEn: { color: colors.textSecondary, fontSize: 11, fontFamily: fontFamilyFor('rajdhani', '700') },
  more: { color: colors.goldHighlight, fontSize: fontSize.sm },
  chips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.chip },
  chipSmall: { paddingVertical: 3 },
  chipOn: { borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  chipText: { color: colors.textSecondary, fontSize: 11 },
  chipTextOn: { color: colors.goldHighlight, fontWeight: fontWeight.bold },
  rates: { flexDirection: 'row', gap: spacing.sm },
  rate: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  rateValue: { fontSize: fontSize.xl, fontFamily: fontFamilyFor('rajdhani', '700') },
  rateLabel: { color: colors.textSecondary, fontSize: 11 },
  source: { color: colors.textMuted, fontSize: 10, textAlign: 'left' },
  dirPill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1 },
  dirText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  patchSummary: { gap: 2 },
  patchSummaryText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  patchSummaryPart: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  patchLine: { color: colors.textSecondary, fontSize: 12, textAlign: 'left', writingDirection: 'ltr' },
  patchHead: { color: colors.text, fontWeight: fontWeight.bold, marginTop: 4 },
  skinRow: { gap: spacing.sm, paddingEnd: spacing.md },
  skin: { width: 96, height: 132, borderRadius: radius.md, borderWidth: 1.5, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  skinWide: { width: '48%', height: 150 },
  skinEmpty: { backgroundColor: '#1C1930' },
  skinShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 56, backgroundColor: 'rgba(9,9,15,0.72)' },
  skinTier: { position: 'absolute', top: 6, alignSelf: 'center', paddingHorizontal: 6, borderRadius: 4 },
  skinTierText: { color: '#0B0A12', fontSize: 8, fontFamily: fontFamilyFor('rajdhani', '700') },
  skinInfo: { position: 'absolute', left: 4, right: 4, bottom: 4, alignItems: 'center' },
  skinName: { color: colors.text, fontSize: 11, lineHeight: 14, textAlign: 'center', fontFamily: fontFamilyFor('cairo', '700') },
  skinPrice: { color: tactical.goldBright, fontSize: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  preview: { height: 220, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.glowBorder, justifyContent: 'flex-end' },
  previewInfo: { padding: spacing.md, backgroundColor: 'rgba(9,9,15,0.6)' },
  previewName: { color: colors.text, fontSize: fontSize.lg, fontFamily: fontFamilyFor('cairo', '800') },
  previewTier: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  subTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  matchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  match: { alignItems: 'center', gap: 2 },
  matchEmpty: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.chip },
  delta: { fontSize: 12, fontFamily: fontFamilyFor('rajdhani', '700') },
  lore: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 22, textAlign: 'left' },
});
