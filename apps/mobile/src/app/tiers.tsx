import type { Hero, HeroRole } from '@abouelela/shared';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { EmptyState, ErrorState, FilterChips, HeroAvatar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { useHeroesByIds } from '@/db';
import { LIVE_TIERS, META_MIN_PICK, liveTiers, percent, type LiveTier, type TierRow } from '@/domain/official/meta';
import { OFFICIAL_RANKS, OFFICIAL_WINDOWS } from '@/domain/official/stats';
import { useOfficialStatsBoard } from '@/features/hero/officialHooks';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

const ROLES: readonly HeroRole[] = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];
const TIER_COLOR: Record<LiveTier, string> = { S: colors.goldHighlight, A: '#A855F7', B: '#38BDF8', C: colors.success, D: colors.textSecondary };

const heroCount = (n: number) => (n === 1 ? 'بطل واحد' : n === 2 ? 'بطلين' : n <= 10 ? `${n} أبطال` : `${n} بطل`);

/** Every hero ordered by this week's official numbers, for the player's own rank. */
export default function TiersScreen() {
  const { t } = useTranslation();
  const isAr = useLocale().locale === 'ar';
  const [rank, setRank] = useState(() => String(useSettingsStore.getState().interests?.rank ?? 101));
  const [days, setDays] = useState('7');
  const [role, setRole] = useState<HeroRole[]>([]);
  const board = useOfficialStatsBoard(Number(rank), Number(days));
  const list = useMemo(() => liveTiers(board.data ?? []), [board.data]);
  const ids = useMemo(() => list.rows.map((r) => r.slug).sort(), [list]);
  const heroes = useHeroesByIds(ids);
  const byId = useMemo(() => new Map((heroes.data ?? []).map((h) => [h.id, h])), [heroes.data]);
  const shown = list.rows.flatMap((r) => {
    const hero = byId.get(r.slug);
    return hero && (role.length === 0 || hero.roles.some((x) => role.includes(x))) ? [{ row: r, hero }] : [];
  });
  const synced = board.data?.[0]?.syncedAt;

  return (
    <Screen back title={isAr ? 'ترتيب الأبطال' : 'Tier list'} subtitle={isAr ? 'مين الأقوى دلوقتي، بأرقام اللعبة الرسمية' : 'Who is strongest now, from the official numbers'}>
      <FilterChips multiple={false} selected={[rank]} onChange={(next) => setRank(next[0] ?? rank)} options={OFFICIAL_RANKS.map((r) => ({ value: String(r.id), label: isAr ? r.ar : r.en }))} accessibilityLabel={isAr ? 'الرانك' : 'Rank'} />
      <FilterChips multiple={false} selected={[days]} onChange={(next) => setDays(next[0] ?? days)} options={OFFICIAL_WINDOWS.map((w) => ({ value: String(w.days), label: isAr ? w.ar : w.en }))} accessibilityLabel={isAr ? 'المدة' : 'Period'} />
      <FilterChips multiple={false} selected={role} onChange={setRole} allLabel={isAr ? 'كل الأدوار' : 'All roles'} options={ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))} accessibilityLabel={isAr ? 'الدور' : 'Role'} />

      {!isSupabaseConfigured() ? (
        <EmptyState icon="cloud-offline-outline" title={isAr ? 'الترتيب محتاج نت' : 'The tier list needs a connection'} />
      ) : board.isPending || (ids.length > 0 && heroes.isPending) ? (
        <SkeletonList count={6} accessibilityLabel={t('common.loading')} />
      ) : (board.isError && !board.data) || heroes.isError ? (
        <ErrorState onRetry={() => { void board.refetch(); void heroes.refetch(); }} />
      ) : shown.length === 0 ? (
        <EmptyState icon="podium-outline" title={isAr ? 'مفيش أرقام للاختيار ده' : 'No numbers for this choice'} />
      ) : (
        LIVE_TIERS.map((tier) => <TierGroup key={tier} tier={tier} heroes={shown.filter((x) => x.row.tier === tier)} />)
      )}

      <Text style={styles.source}>
        {isAr
          ? `الأرقام من mobilelegends.com${synced ? `، آخر تحديث ${new Date(synced).toLocaleDateString('ar-EG-u-nu-latn')}` : ''}. الترتيب S لـ D حساب MOBA PRO من نسبة الفوز والبان، مش ترتيب رسمي.`
          : `Numbers from mobilelegends.com${synced ? `, updated ${new Date(synced).toLocaleDateString('en-GB')}` : ''}. The S to D order is worked out by MOBA PRO from win and ban rates; it is not an official ranking.`}
      </Text>
      {list.tooFew.length > 0 ? (
        <Text style={styles.source}>
          {isAr ? `${heroCount(list.tooFew.length)} بره الترتيب لأن الاختيار أقل من ${percent(META_MIN_PICK)}.` : `${list.tooFew.length} heroes are left out: picked in less than ${percent(META_MIN_PICK)} of matches.`}
        </Text>
      ) : null}
    </Screen>
  );
}

function TierGroup({ tier, heroes }: { tier: LiveTier; heroes: { row: TierRow; hero: Hero }[] }) {
  const isAr = useLocale().locale === 'ar';
  const l = useLocalized();
  if (heroes.length === 0) return null;
  const color = TIER_COLOR[tier];
  return (
    <View style={[styles.group, { borderColor: `${color}66` }]}>
      <View style={[styles.head, { backgroundColor: `${color}1A` }]}>
        <Text numeric style={[styles.tier, { color }]}>{tier}</Text>
        <Text style={styles.count}>{isAr ? heroCount(heroes.length) : `${heroes.length} heroes`}</Text>
      </View>
      {heroes.map(({ row, hero }) => (
        <Pressable
          key={row.slug}
          onPress={() => router.push(`/hero/${row.slug}` as Href)}
          accessibilityRole="button"
          accessibilityLabel={isAr ? `${l(hero.name)}، رقم ${row.rank}، فوز ${percent(row.winRate)}` : `${l(hero.name)}, number ${row.rank}, win rate ${percent(row.winRate)}`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text numeric style={styles.rank}>{row.rank}</Text>
          <HeroAvatar hero={hero} size={42} glow={false} />
          <Text style={styles.name} numberOfLines={1}>{l(hero.name)}</Text>
          <Rate label={isAr ? 'فوز' : 'Win'} value={percent(row.winRate)} color={row.winRate >= 0.5 ? colors.success : colors.danger} />
          <Rate label={isAr ? 'اختيار' : 'Pick'} value={percent(row.pickRate)} color="#60A5FA" />
          <Rate label={isAr ? 'بان' : 'Ban'} value={percent(row.banRate)} color={colors.goldHighlight} />
        </Pressable>
      ))}
    </View>
  );
}

function Rate({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.rate}>
      <Text numeric style={[styles.rateValue, { color }]}>{value}</Text>
      <Text style={styles.rateLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: tactical.gunmetalDeep },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  tier: { fontSize: 28, lineHeight: 36, fontWeight: fontWeight.black },
  count: { color: colors.textSecondary, fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 58, paddingHorizontal: spacing.md, borderTopWidth: 1, borderTopColor: tactical.steel },
  pressed: { opacity: 0.75 },
  rank: { width: 26, color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'center' },
  name: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  rate: { width: 48, alignItems: 'center' },
  rateValue: { fontSize: 14, fontWeight: fontWeight.black },
  rateLabel: { color: colors.textSecondary, fontSize: 12 },
  source: { color: colors.textSecondary, fontSize: 12, lineHeight: 19, textAlign: 'left' },
});
