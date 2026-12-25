import type { Hero } from '@abouelela/shared';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { EmptyState, ErrorState, HeroAvatar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { useHeroes } from '@/db';
import { PATCH_FILTERS, countChanges, orderChanges, patchLabelAr, patchNameAr, readPatch, type ChangeKind, type PatchFilter, type PatchLine } from '@/domain/official/patch';
import { patchSummaryAr, type PatchChange } from '@/domain/official/stats';
import { useLatestPatch } from '@/features/hero/officialHooks';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

export const PATCH_KINDS: Record<ChangeKind, { ar: string; en: string; one: { ar: string; en: string }; color: string }> = {
  buff: { ar: 'اتقوّوا', en: 'Buffed', one: { ar: 'تقوية', en: 'Buff' }, color: colors.success },
  nerf: { ar: 'اتضعّفوا', en: 'Nerfed', one: { ar: 'إضعاف', en: 'Nerf' }, color: '#F87171' },
  adjust: { ar: 'اتعدّلوا', en: 'Adjusted', one: { ar: 'تعديل', en: 'Adjusted' }, color: colors.goldHighlight },
};
const NO_HEROES: string[] = [];

/** The whole latest patch: how many went up and down, then one quiet row per hero that opens to its numbers. */
export function PatchView({ initial = 'all' }: { initial?: PatchFilter }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const patch = useLatestPatch();
  const heroes = useHeroes();
  const mine = useSettingsStore((s) => s.interests?.heroes) ?? NO_HEROES;
  const [filter, setFilter] = useState<PatchFilter>(initial);
  const [open, setOpen] = useState<string | null>(null);
  const byId = useMemo(() => new Map((heroes.data ?? []).map((h) => [h.id, h])), [heroes.data]);
  const changes = useMemo(() => patch.data?.changes ?? [], [patch.data]);
  const counts = useMemo(() => countChanges(changes), [changes]);
  const list = useMemo(() => orderChanges(changes, filter, mine), [changes, filter, mine]);

  if (!isSupabaseConfigured()) return <EmptyState icon="cloud-offline-outline" title={isAr ? 'أخبار الباتش محتاجة نت' : 'Patch news needs a connection'} />;
  if (patch.isPending || heroes.isPending) return <SkeletonList count={6} accessibilityLabel={t('common.loading')} />;
  if (patch.isError && !patch.data) return <ErrorState onRetry={() => void patch.refetch()} />;
  if (!patch.data) return <EmptyState icon="newspaper-outline" title={isAr ? 'لسه مفيش باتش هنا' : 'No patch here yet'} />;
  const date = patch.data.publishedAt ? new Date(patch.data.publishedAt).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  return (
    <View style={styles.col}>
      <ChamferBox corners={tactical.goldEdge} style={styles.top}>
        <Text style={styles.eyebrow}>{isAr ? 'آخر باتش رسمي' : 'Latest official patch'}</Text>
        <Text numeric style={styles.version}>{patch.data.version}</Text>
        {date ? <Text style={styles.muted}>{isAr ? `نزل يوم ${date}` : `Released ${date}`}</Text> : null}
        <View style={styles.counts} accessibilityRole="tablist">
          {PATCH_FILTERS.map((f) => {
            const on = f === filter;
            const color = f === 'all' ? colors.text : PATCH_KINDS[f].color;
            return (
              <Pressable
                key={f}
                onPress={() => {
                  setFilter(f);
                  setOpen(null);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.count, on && { borderColor: color, backgroundColor: `${color}1A` }, pressed && styles.pressed]}
              >
                <Text numeric style={[styles.countValue, { color }]}>{counts[f]}</Text>
                <Text style={[styles.countLabel, on && styles.countOn]} numberOfLines={1}>{f === 'all' ? (isAr ? 'الكل' : 'All') : PATCH_KINDS[f][locale]}</Text>
              </Pressable>
            );
          })}
        </View>
      </ChamferBox>

      {changes.length === 0 ? <EmptyState icon="time-outline" title={isAr ? 'تفاصيل الأبطال لسه ماوصلتش' : 'Hero details have not arrived yet'} message={isAr ? 'بنجيبها من الموقع الرسمي أول ما تنزل.' : 'They come from the official site as soon as they are out.'} /> : null}
      {list.map((c) => (
        <HeroChange key={c.slug} change={c} hero={byId.get(c.slug)} mine={mine.includes(c.slug)} open={open === c.slug} onToggle={setOpen} />
      ))}
      <Text style={styles.source}>
        {isAr ? 'المصدر: mobilelegends.com. تعديلات الأبطال بس، والنصوص الإنجليزي منقولة زي ما نزلت.' : 'Source: mobilelegends.com. Hero changes only, in the words of the official notes.'}
      </Text>
    </View>
  );
}

const HeroChange = memo(function HeroChange({ change, hero, mine, open, onToggle }: { change: PatchChange; hero: Hero | undefined; mine: boolean; open: boolean; onToggle: (slug: string | null) => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const kind = PATCH_KINDS[change.direction];
  const name = hero ? l(hero.name) : change.name;
  const Arrow = open ? ChevronUp : ChevronDown;
  const parts = readPatch(change.lines).parts.flatMap((p) => p.name ?? []);
  const summary = isAr ? patchSummaryAr(change.lines).join(' · ') : parts.join(' · ');
  return (
    <View style={[styles.card, { borderStartColor: kind.color }]}>
      <Pressable onPress={() => onToggle(open ? null : change.slug)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${name}, ${kind.one[locale]}. ${summary}`} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        {hero ? <HeroAvatar hero={hero} size={46} ringColor={kind.color} glow={false} /> : null}
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{name}</Text>
            <Text style={[styles.kind, { color: kind.color, borderColor: `${kind.color}66` }]}>{kind.one[locale]}</Text>
            {mine ? <Text style={[styles.kind, styles.mine]}>{isAr ? 'من أبطالك' : 'Yours'}</Text> : null}
          </View>
          {summary ? <Text style={styles.muted} numberOfLines={open ? undefined : 1}>{summary}</Text> : null}
        </View>
        <Arrow size={20} color={colors.textSecondary} />
      </Pressable>
      {open ? <Details change={change} hasPage={Boolean(hero)} /> : null}
    </View>
  );
});

function Details({ change, hasPage }: { change: PatchChange; hasPage: boolean }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { reason, parts } = readPatch(change.lines);
  return (
    <View style={styles.details}>
      {parts.map((p, i) => (
        <View key={i} style={styles.part}>
          {p.name ? (
            <View style={styles.nameRow}>
              <View style={[styles.dot, { backgroundColor: PATCH_KINDS[p.direction].color }]} />
              <Text style={styles.partName}>{isAr ? patchNameAr(p.name) : p.name}</Text>
              <Text style={[styles.partKind, { color: PATCH_KINDS[p.direction].color }]}>{PATCH_KINDS[p.direction].one[locale]}</Text>
            </View>
          ) : null}
          {p.lines.map((line, n) => <Line key={n} line={line} isAr={isAr} />)}
        </View>
      ))}
      {reason ? (
        <View style={styles.part}>
          <Text style={styles.label}>{isAr ? 'كلام المطورين (بالإنجليزي)' : "Developers' note"}</Text>
          <Text style={styles.english}>{reason}</Text>
        </View>
      ) : null}
      {hasPage ? (
        <Pressable onPress={() => router.push({ pathname: '/hero/[id]', params: { id: change.slug } })} accessibilityRole="link" style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={styles.linkText}>{isAr ? 'افتح صفحة البطل' : 'Open the hero page'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Line({ line, isAr }: { line: PatchLine; isAr: boolean }) {
  if (line.kind !== 'value') {
    const tag = line.kind === 'new' ? (isAr ? 'جديد' : 'New') : line.kind === 'removed' ? (isAr ? 'اتشال' : 'Removed') : null;
    return (
      <View style={styles.gap}>
        {tag ? <Text style={[styles.label, { color: line.kind === 'new' ? colors.success : '#F87171' }]}>{tag}</Text> : null}
        <Text style={styles.english}>{line.text}</Text>
      </View>
    );
  }
  return (
    <View style={styles.gap}>
      {line.label ? <Text style={styles.label}>{isAr ? patchLabelAr(line.label) : line.label}</Text> : null}
      <View style={styles.values}>
        <View style={styles.value}>
          <Text style={styles.valueHead}>{isAr ? 'كان' : 'Was'}</Text>
          <Text style={styles.was}>{line.from}</Text>
        </View>
        <View style={[styles.value, styles.valueNow]}>
          <Text style={styles.valueHead}>{isAr ? 'بقى' : 'Now'}</Text>
          <Text style={styles.now}>{line.to}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  col: { gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  gap: { gap: 4 },
  top: { padding: spacing.lg, gap: 2 },
  eyebrow: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  version: { color: colors.text, fontSize: 34, lineHeight: 42, fontWeight: fontWeight.black, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  counts: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  count: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderWidth: 1, borderColor: tactical.steel, borderRadius: 6 },
  countValue: { fontSize: 22, lineHeight: 28, fontWeight: fontWeight.black },
  countLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: fontWeight.bold },
  countOn: { color: colors.text },
  card: { borderWidth: 1, borderColor: tactical.steel, borderStartWidth: 3, borderRadius: 8, backgroundColor: tactical.gunmetalDeep, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 68, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  kind: { fontSize: 12, lineHeight: 18, fontWeight: fontWeight.bold, borderWidth: 1, borderRadius: 4, paddingHorizontal: 6 },
  mine: { color: '#C4B5FD', borderColor: '#7C3AED' },
  details: { gap: spacing.lg, padding: spacing.md, borderTopWidth: 1, borderTopColor: tactical.steel },
  part: { gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  partName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  partKind: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  values: { flexDirection: 'row', gap: spacing.sm },
  value: { flex: 1, padding: spacing.sm, gap: 2, borderRadius: 6, backgroundColor: '#17181D' },
  valueNow: { backgroundColor: '#221C10' },
  valueHead: { color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
  was: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, writingDirection: 'ltr', textAlign: 'left' },
  now: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21, fontWeight: fontWeight.bold, writingDirection: 'ltr', textAlign: 'left' },
  english: { color: colors.text, fontSize: fontSize.sm, lineHeight: 22, writingDirection: 'ltr', textAlign: 'left' },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tactical.goldEdge, borderRadius: 6 },
  linkText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  source: { color: colors.textSecondary, fontSize: 12, lineHeight: 19, textAlign: 'left' },
  pressed: { opacity: 0.8 },
});
