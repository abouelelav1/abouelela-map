import type { HeroSkill } from '@abouelela/shared';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Copy, Pencil, Share2, Trash2, Wand2 } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { QuickViewSheet, type QuickViewTarget } from '@/components/QuickViewSheet';
import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { useBattleSpells, useBuild, useCountersFor, useEmblems, useHero, useHeroSkills, useItemsByIds } from '@/db';
import { buildCost } from '@/domain/builds/draft';
import { useRecordMission } from '@/hooks/useMissionPing';
import { buildShareText, encodeBuildCode } from '@/domain/builds/share';
import { useDeleteBuild, useMyBuild } from '@/features/builds/hooks';
import { GuideCard } from '@/features/hero/BuildsTab';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { confirmAction } from '@/lib/confirm';
import { analytics } from '@/services/analytics';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** One build (editorial or the player's own) in the hero guide layout, with share / customize. */
export default function BuildDetailsScreen() {
  const { t } = useTranslation();
  const l = useLocalized();
  const { locale } = useLocale();
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const mine = useMyBuild(id);
  const editorial = useBuild(mine.isSuccess && !mine.data ? id : undefined);
  const build = mine.data?.build ?? editorial.data ?? null;
  const isMine = Boolean(mine.data);

  const hero = useHero(build?.heroId);
  const skills = useHeroSkills(build?.heroId);
  const counters = useCountersFor(build?.heroId);
  const emblems = useEmblems();
  const spells = useBattleSpells();
  const itemIds = useMemo(() => (build ? [...build.itemIds, ...build.spareItemIds] : []), [build]);
  const items = useItemsByIds(itemIds);
  const del = useDeleteBuild();
  const [quickView, setQuickView] = useState<QuickViewTarget | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (build) analytics.track({ name: 'build_viewed', buildId: build.id, mine: isMine });
  }, [build?.id, isMine]); // eslint-disable-line react-hooks/exhaustive-deps

  const itemById = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data]);
  const loading = mine.isPending || (!mine.data && editorial.isPending && editorial.fetchStatus !== 'idle') || (build && (hero.isPending || items.isPending || emblems.isPending || spells.isPending));
  const failed = mine.isError || editorial.isError || hero.isError || items.isError;

  const recordMission = useRecordMission();

  const shareText = () => {
    if (!build || !hero.data) return '';
    const emblem = emblems.data?.find((e) => e.id === build.emblemId);
    const spell = spells.data?.find((s) => s.id === build.battleSpellId);
    return buildShareText({
      heroName: l(hero.data.name),
      title: l(build.title),
      itemNames: build.itemIds.map((iid) => (itemById.get(iid) ? l(itemById.get(iid)!.name) : iid)),
      emblemName: emblem ? l(emblem.name) : null,
      spellName: spell ? l(spell.name) : null,
      totalCost: buildCost(build.itemIds, itemById),
      code: encodeBuildCode(build, locale),
      labels: t('builds.shareLabels', { returnObjects: true }) as { items: string; emblem: string; spell: string; cost: string; importHint: string },
    });
  };

  const onShare = async () => {
    const message = shareText();
    if (!message) return;
    analytics.track({ name: 'build_shared', method: 'share' });
    recordMission('share_build');
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
      await Clipboard.setStringAsync(message);
      flashCopied();
      return;
    }
    await Share.share({ message }).catch(() => undefined);
  };

  const flashCopied = () => {
    setCopied(true);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => setCopied(false), 1800);
  };

  const onCopyCode = async () => {
    if (!build) return;
    await Clipboard.setStringAsync(encodeBuildCode(build, locale));
    analytics.track({ name: 'build_shared', method: 'copy_code' });
    flashCopied();
  };

  const onDelete = async () => {
    if (!build) return;
    const ok = await confirmAction(t('builds.deleteConfirm'), { confirm: t('builds.delete'), cancel: t('common.cancel') });
    if (!ok) return;
    await del.mutateAsync(build.id).catch(() => undefined);
    analytics.track({ name: 'build_deleted' });
    router.replace({ pathname: '/builds', params: { tab: 'mine' } });
  };

  let body: ReactNode;
  if (loading) {
    body = <SkeletonList count={2} variant="detail" accessibilityLabel={t('common.loading')} />;
  } else if (failed) {
    body = <ErrorState onRetry={() => [mine, editorial, hero, items].forEach((q) => void q.refetch())} />;
  } else if (!build || !hero.data) {
    body = <EmptyState icon="hammer-outline" title={t('builds.notFoundTitle')} message={t('builds.notFoundBody')} />;
  } else {
    const pick = <T,>(ids: readonly string[], map: Map<string, T>) => ids.map((x) => map.get(x)).filter((x): x is T => Boolean(x));
    const skillBySlot = new Map((skills.data ?? []).map((s) => [s.slot, s]));
    const spell = spells.data?.find((s) => s.id === build.battleSpellId);
    body = (
      <>
        {saved ? (
          <View style={styles.banner} accessibilityLiveRegion="polite">
            <CheckCircle2 size={18} color={colors.success} />
            <Text style={styles.bannerText}>{saved === 'synced' ? t('builds.creator.saved') : t('builds.creator.savedLocal')}</Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <ActionButton icon={<Share2 size={16} color={colors.text} />} label={t('builds.share')} onPress={() => void onShare()} primary />
          <ActionButton icon={<Copy size={16} color={colors.goldHighlight} />} label={copied ? t('builds.copied') : t('builds.copyCode')} onPress={() => void onCopyCode()} />
        </View>
        <View style={styles.actions}>
          {isMine ? (
            <>
              <ActionButton icon={<Pencil size={16} color={colors.text} />} label={t('builds.edit')} onPress={() => router.push({ pathname: '/builds/create', params: { edit: build.id } })} />
              <ActionButton icon={<Trash2 size={16} color={colors.danger} />} label={t('builds.delete')} onPress={() => void onDelete()} danger />
            </>
          ) : (
            <ActionButton icon={<Wand2 size={16} color={colors.text} />} label={t('builds.customize')} onPress={() => router.push({ pathname: '/builds/create', params: { from: build.id } })} />
          )}
        </View>
        <GuideCard
          build={build}
          items={pick(build.itemIds, itemById)}
          spares={pick(build.spareItemIds, itemById)}
          emblem={emblems.data?.find((e) => e.id === build.emblemId)}
          spells={spell ? [spell] : []}
          priority={build.skillPriority.map((slot) => skillBySlot.get(slot)).filter((s): s is HeroSkill => Boolean(s))}
          counteredBy={(counters.data ?? []).slice(0, 4)}
          onQuickView={setQuickView}
          onOpenHero={(heroId) => router.push({ pathname: '/hero/[id]', params: { id: heroId } })}
        />
      </>
    );
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={hero.data ? l(hero.data.name) : t('builds.title')} subtitle={build ? l(build.title) : undefined} />
          {body}
        </ScrollView>
      </SafeAreaView>
      <QuickViewSheet target={quickView} onClose={() => setQuickView(null)} />
    </GradientBackground>
  );
}

function ActionButton({ icon, label, onPress, primary, danger }: { icon: ReactNode; label: string; onPress: () => void; primary?: boolean; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, primary && styles.primary, danger && styles.danger, pressed && styles.pressed]}
    >
      {icon}
      <Text style={[styles.actionText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.chip,
  },
  primary: { borderColor: 'rgba(124,58,237,0.7)', backgroundColor: 'rgba(124,58,237,0.25)' },
  danger: { borderColor: 'rgba(239,68,68,0.5)' },
  actionText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(16,185,129,0.45)', backgroundColor: 'rgba(16,185,129,0.1)' },
  bannerText: { flex: 1, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
});
