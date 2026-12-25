import { LANES, type Build, type Emblem, type Item, type SkillUpgradeSlot } from '@abouelela/shared';
import { randomUUID } from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, Plus, Repeat, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useRecordMission } from '@/hooks/useMissionPing';
import { HeroPickerSheet } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { ErrorState, HeroAvatar, ItemTile, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { useBattleSpells, useBuild, useCurrentGameVersion, useEmblems, useHero, useHeroSkills, useItems } from '@/db';
import {
  BUILD_SLOTS,
  MAX_NOTES,
  MAX_TITLE,
  buildCost,
  draftFromBuild,
  draftToBuild,
  emptyDraft,
  moveItem,
  placeItem,
  toggleTalent,
  validateDraft,
  type BuildDraft,
} from '@/domain/builds/draft';
import { ItemPickerSheet } from '@/features/builds/ItemPickerSheet';
import { useMyBuild, useSaveBuild } from '@/features/builds/hooks';
import { SLOT_SHORT } from '@/features/hero/skillVisuals';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { analytics } from '@/services/analytics';
import { useImportedBuildStore } from '@/stores/importedBuildStore';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const SKILL_SLOTS: SkillUpgradeSlot[] = ['s1', 's2', 's3', 'ultimate'];
type PickerTarget = { kind: 'core'; slot: number } | { kind: 'spare' } | null;

/**
 * Build creator. Modes: new (optional ?heroId), ?edit=<my build id>, ?from=<any build id>
 * (customize a copy) and ?source=import (a pasted build code handed over by the list screen).
 */
export default function BuildCreatorScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const params = useLocalSearchParams<{ edit?: string; from?: string; heroId?: string; source?: string }>();
  const sourceId = params.edit ?? params.from;
  const mySource = useMyBuild(sourceId);
  const editorialSource = useBuild(sourceId && mySource.isSuccess && !mySource.data ? sourceId : undefined);
  const takeImported = useImportedBuildStore((s) => s.take);
  const [draft, setDraft] = useState<BuildDraft | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const initialised = useRef(false);

  useEffect(() => {
    if (initialised.current) return;
    if (params.source === 'import') {
      const imported = takeImported();
      initialised.current = true;
      setDraft(imported ? draftFromBuild(imported, imported.id, locale) : emptyDraft(randomUUID()));
      return;
    }
    if (!sourceId) {
      initialised.current = true;
      setDraft(emptyDraft(randomUUID(), params.heroId ?? null));
      return;
    }
    if (mySource.isPending) return;
    const source: Build | null = mySource.data?.build ?? editorialSource.data ?? null;
    if (!source && editorialSource.isPending && editorialSource.fetchStatus !== 'idle') return;
    initialised.current = true;
    if (source) {
      const keepId = Boolean(params.edit && mySource.data);
      setDraft(draftFromBuild(source, keepId ? source.id : randomUUID(), locale));
      setIsPublic(keepId ? (mySource.data?.isPublic ?? false) : false);
    } else {
      setDraft(emptyDraft(randomUUID()));
    }
  }, [params.source, params.edit, params.heroId, sourceId, mySource.isPending, mySource.data, editorialSource.data, editorialSource.isPending, editorialSource.fetchStatus, takeImported, locale]);

  const editing = Boolean(params.edit && mySource.data);

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          {draft ? (
            <Editor draft={draft} setDraft={setDraft} isPublic={isPublic} setIsPublic={setIsPublic} isNew={!editing} title={editing ? t('builds.creator.titleEdit') : t('builds.creator.titleNew')} />
          ) : (
            <View style={styles.content}>
              <BackHeader title={t('builds.creator.titleNew')} />
              {mySource.isError || editorialSource.isError ? (
                <ErrorState onRetry={() => [mySource, editorialSource].forEach((q) => void q.refetch())} />
              ) : (
                <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />
              )}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

interface EditorProps {
  draft: BuildDraft;
  setDraft: (updater: (d: BuildDraft | null) => BuildDraft | null) => void;
  isPublic: boolean;
  setIsPublic: (v: boolean) => void;
  isNew: boolean;
  title: string;
}

function Editor({ draft, setDraft, isPublic, setIsPublic, isNew, title }: EditorProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const { userId } = useAuthSession();
  const hero = useHero(draft.heroId ?? undefined);
  const skills = useHeroSkills(draft.heroId ?? undefined);
  const items = useItems();
  const emblems = useEmblems();
  const spells = useBattleSpells();
  const version = useCurrentGameVersion();
  const save = useSaveBuild();
  const recordMission = useRecordMission();
  const [heroPicker, setHeroPicker] = useState(false);
  const [picker, setPicker] = useState<PickerTarget>(null);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [showIssues, setShowIssues] = useState(false);

  const itemsById = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data]);
  const emblem = emblems.data?.find((e) => e.id === draft.emblemId);
  const issues = useMemo(() => validateDraft(draft, itemsById), [draft, itemsById]);
  const used = useMemo(() => new Set([...draft.itemIds, ...draft.spareItemIds].filter((x): x is string => Boolean(x))), [draft.itemIds, draft.spareItemIds]);
  const heroSlots = new Set((skills.data ?? []).map((s) => s.slot));
  const availableSkillSlots = SKILL_SLOTS.filter((s) => skills.data === undefined || heroSlots.has(s));

  const update = (patch: Partial<BuildDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const haptic = () => Platform.OS !== 'web' && void Haptics.selectionAsync();

  const onPickItem = (item: Item) => {
    if (picker?.kind === 'core') update({ itemIds: placeItem(draft.itemIds, item.id, picker.slot) });
    if (picker?.kind === 'spare') update({ spareItemIds: [...draft.spareItemIds, item.id].slice(0, 2) });
    setPicker(null);
    setActiveSlot(null);
  };

  const selectEmblem = (next: Emblem) => {
    haptic();
    if (next.id === draft.emblemId) return update({ emblemId: null, emblemTalentIds: [] });
    const ownTalents = new Set(next.talents.map((x) => x.id));
    update({ emblemId: next.id, emblemTalentIds: draft.emblemTalentIds.filter((id) => ownTalents.has(id)) });
  };

  const toggleSkill = (slot: SkillUpgradeSlot) => {
    haptic();
    const current = draft.skillPriority;
    update({ skillPriority: current.includes(slot) ? current.filter((s) => s !== slot) : [...current, slot].slice(0, 3) });
  };

  const onSave = async () => {
    setShowIssues(true);
    if (issues.length > 0 || !version.data) return;
    const build = draftToBuild(draft, version.data.id);
    const saved = await save.mutateAsync({ build, isPublic: Boolean(userId) && isPublic });
    recordMission('save_build');
    analytics.track({ name: 'build_saved', heroId: build.heroId, isNew, synced: Boolean(saved.syncedAt) });
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace({ pathname: '/builds/[id]', params: { id: build.id, saved: saved.syncedAt ? 'synced' : 'local' } });
  };

  if (items.isPending || emblems.isPending || spells.isPending || version.isPending) {
    return (
      <View style={styles.content}>
        <BackHeader title={title} />
        <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />
      </View>
    );
  }
  if (items.isError || emblems.isError || spells.isError || version.isError) {
    return (
      <View style={styles.content}>
        <BackHeader title={title} />
        <ErrorState onRetry={() => [items, emblems, spells, version].forEach((q) => void q.refetch())} />
      </View>
    );
  }

  const active = activeSlot !== null ? draft.itemIds[activeSlot] : null;
  const cost = buildCost(draft.itemIds, itemsById);

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <BackHeader title={title} />

        <Section title={t('builds.creator.hero')}>
          <Pressable onPress={() => setHeroPicker(true)} accessibilityRole="button" style={({ pressed }) => [styles.heroRow, pressed && styles.pressed]}>
            {hero.data ? <HeroAvatar hero={hero.data} size={52} showRoleBadge /> : <View style={styles.heroEmpty}><Plus size={22} color={colors.primaryHover} /></View>}
            <Text style={styles.heroName}>{hero.data ? l(hero.data.name) : t('builds.creator.pickHero')}</Text>
            <Repeat size={16} color={colors.textSecondary} />
          </Pressable>
        </Section>

        <Section title={t('builds.creator.buildTitle')}>
          <TextInput
            value={draft.title}
            onChangeText={(v) => update({ title: v })}
            maxLength={MAX_TITLE + 10}
            placeholder={t('builds.creator.buildTitlePlaceholder')}
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            accessibilityLabel={t('builds.creator.buildTitle')}
          />
          <Text numeric style={[styles.counter, draft.title.trim().length > MAX_TITLE && styles.over]}>
            {draft.title.trim().length}/{MAX_TITLE}
          </Text>
        </Section>

        <Section title={t('builds.creator.items')} trailing={<Text numeric style={styles.cost}>{cost}</Text>}>
          <View style={styles.slots}>
            {draft.itemIds.map((id, slot) => {
              const item = id ? itemsById.get(id) : undefined;
              return (
                <View key={slot} style={styles.slotCell}>
                  {item ? (
                    <View style={[styles.slotWrap, activeSlot === slot && styles.slotActive]}>
                      <ItemTile item={item} variant="slot" size={58} badge={String(slot + 1)} onPress={() => setActiveSlot(activeSlot === slot ? null : slot)} />
                    </View>
                  ) : (
                    <Pressable onPress={() => setPicker({ kind: 'core', slot })} accessibilityRole="button" accessibilityLabel={t('builds.creator.pickItem')} style={({ pressed }) => [styles.emptySlot, pressed && styles.pressed]}>
                      <Plus size={20} color={colors.primaryHover} />
                      <Text numeric style={styles.slotNo}>{slot + 1}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
          {active && activeSlot !== null ? (
            <View style={styles.toolbar}>
              <Text style={styles.toolbarName} numberOfLines={1}>{l(itemsById.get(active)!.name)}</Text>
              <Tool label={t('builds.creator.moveUp')} disabled={activeSlot === 0} onPress={() => { update({ itemIds: moveItem(draft.itemIds, activeSlot, -1) }); setActiveSlot(activeSlot - 1); }}>
                {isRTL() ? <ChevronRight size={18} color={colors.text} /> : <ChevronLeft size={18} color={colors.text} />}
              </Tool>
              <Tool label={t('builds.creator.moveDown')} disabled={activeSlot === BUILD_SLOTS - 1} onPress={() => { update({ itemIds: moveItem(draft.itemIds, activeSlot, 1) }); setActiveSlot(activeSlot + 1); }}>
                {isRTL() ? <ChevronLeft size={18} color={colors.text} /> : <ChevronRight size={18} color={colors.text} />}
              </Tool>
              <Tool label={t('builds.creator.pickItem')} onPress={() => setPicker({ kind: 'core', slot: activeSlot })}>
                <Repeat size={16} color={colors.goldHighlight} />
              </Tool>
              <Tool label={t('builds.creator.remove')} onPress={() => { const next = [...draft.itemIds]; next[activeSlot] = null; update({ itemIds: next }); setActiveSlot(null); }}>
                <X size={18} color={colors.danger} />
              </Tool>
            </View>
          ) : (
            <Text style={styles.hint}>{t('builds.creator.tapSlot')}</Text>
          )}
        </Section>

        <Section title={t('builds.creator.spares')}>
          <View style={styles.spares}>
            {draft.spareItemIds.map((id) => {
              const item = itemsById.get(id);
              return item ? (
                <View key={id} style={styles.spareCell}>
                  <ItemTile item={item} variant="slot" size={48} />
                  <Pressable onPress={() => update({ spareItemIds: draft.spareItemIds.filter((x) => x !== id) })} accessibilityRole="button" accessibilityLabel={t('builds.creator.remove')} style={styles.spareRemove}>
                    <X size={12} color={colors.text} />
                  </Pressable>
                </View>
              ) : null;
            })}
            {draft.spareItemIds.length < 2 ? (
              <Pressable onPress={() => setPicker({ kind: 'spare' })} accessibilityRole="button" accessibilityLabel={t('builds.creator.pickItem')} style={({ pressed }) => [styles.emptySlot, styles.spareEmpty, pressed && styles.pressed]}>
                <Plus size={18} color={colors.goldHighlight} />
              </Pressable>
            ) : null}
          </View>
        </Section>

        <Section title={t('builds.creator.emblem')}>
          <Chips>
            {(emblems.data ?? []).map((e) => (
              <Chip key={e.id} label={l(e.name)} selected={draft.emblemId === e.id} onPress={() => selectEmblem(e)} />
            ))}
          </Chips>
          {emblem ? (
            <>
              <Text style={styles.sub}>{t('builds.creator.talents')}</Text>
              {[1, 2, 3].map((tier) => {
                const talents = emblem.talents.filter((x) => x.tier === tier);
                if (talents.length === 0) return null;
                return (
                  <View key={tier} style={styles.tierRow}>
                    <Text numeric style={styles.tierLabel}>{t('guides.talentTier', { tier })}</Text>
                    <Chips>
                      {talents.map((talent) => (
                        <Chip
                          key={talent.id}
                          label={l(talent.name)}
                          selected={draft.emblemTalentIds.includes(talent.id)}
                          gold
                          onPress={() => {
                            haptic();
                            update({ emblemTalentIds: toggleTalent(draft.emblemTalentIds, talent.id, (id) => emblem.talents.find((x) => x.id === id)?.tier) });
                          }}
                        />
                      ))}
                    </Chips>
                  </View>
                );
              })}
            </>
          ) : null}
        </Section>

        <Section title={t('builds.creator.spell')}>
          <Chips>
            {(spells.data ?? []).map((s) => (
              <Chip key={s.id} label={l(s.name)} selected={draft.battleSpellId === s.id} gold onPress={() => { haptic(); update({ battleSpellId: draft.battleSpellId === s.id ? null : s.id }); }} />
            ))}
          </Chips>
        </Section>

        <Section title={t('builds.creator.lane')}>
          <Chips>
            {LANES.map((lane) => (
              <Chip key={lane} label={t(`lanes.${lane}`)} selected={draft.lane === lane} onPress={() => { haptic(); update({ lane: draft.lane === lane ? null : lane }); }} />
            ))}
          </Chips>
        </Section>

        <Section title={t('builds.creator.skillPriority')}>
          <Chips>
            {availableSkillSlots.map((slot) => {
              const order = draft.skillPriority.indexOf(slot);
              return <Chip key={slot} label={order >= 0 ? `${order + 1} · ${SLOT_SHORT[slot]}` : SLOT_SHORT[slot]} selected={order >= 0} onPress={() => toggleSkill(slot)} numeric />;
            })}
          </Chips>
        </Section>

        <Section title={t('builds.creator.notes')}>
          <TextInput
            value={draft.notes}
            onChangeText={(v) => update({ notes: v })}
            multiline
            maxLength={MAX_NOTES + 50}
            placeholder={t('builds.creator.notesPlaceholder')}
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, styles.notes]}
            accessibilityLabel={t('builds.creator.notes')}
          />
          <Text numeric style={[styles.counter, draft.notes.trim().length > MAX_NOTES && styles.over]}>
            {draft.notes.trim().length}/{MAX_NOTES}
          </Text>
        </Section>

        {userId ? (
          <GradientCard contentStyle={styles.switchRow}>
            <Text style={styles.switchLabel}>{t('builds.creator.makePublic')}</Text>
            <Switch value={isPublic} onValueChange={setIsPublic} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.text} />
          </GradientCard>
        ) : null}

        {showIssues && issues.length > 0 ? (
          <View style={styles.issues} accessibilityLiveRegion="polite">
            {issues.map((issue) => (
              <Text key={issue} style={styles.issue}>• {t(`builds.creator.issues.${issue}`)}</Text>
            ))}
          </View>
        ) : null}
        {save.isError ? <Text style={styles.issue}>{t('common.errorBody')}</Text> : null}

        <GradientButton label={t('builds.creator.save')} onPress={() => void onSave()} disabled={save.isPending} />
      </ScrollView>

      <HeroPickerSheet
        visible={heroPicker}
        title={t('builds.creator.pickHero')}
        selectedId={draft.heroId}
        onClose={() => setHeroPicker(false)}
        onSelect={(h) => update({ heroId: h.id, lane: draft.lane ?? h.lanes[0] ?? null, skillPriority: [] })}
      />
      <ItemPickerSheet
        visible={picker !== null}
        title={t('builds.creator.pickItem')}
        disabledIds={picker?.kind === 'core' && draft.itemIds[picker.slot] ? new Set([...used].filter((x) => x !== draft.itemIds[picker.slot])) : used}
        onSelect={onPickItem}
        onClose={() => setPicker(null)}
      />
    </>
  );
}

function Section({ title, trailing, children }: { title: string; trailing?: ReactNode; children: ReactNode }) {
  return (
    <GradientCard contentStyle={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
        {trailing}
      </View>
      {children}
    </GradientCard>
  );
}

const Chips = ({ children }: { children: ReactNode }) => <View style={styles.chips}>{children}</View>;

function Chip({ label, selected, onPress, gold, numeric }: { label: string; selected: boolean; onPress: () => void; gold?: boolean; numeric?: boolean }) {
  const accent = gold ? colors.goldHighlight : colors.primaryHover;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, selected && { borderColor: accent, backgroundColor: gold ? 'rgba(245,158,11,0.16)' : 'rgba(124,58,237,0.28)' }, pressed && styles.pressed]}
    >
      <Text numeric={numeric} style={[styles.chipText, selected && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function Tool({ label, onPress, disabled, children }: { label: string; onPress: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.tool, disabled && styles.toolDisabled, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl * 2 },
  pressed: { opacity: 0.8 },
  section: { padding: spacing.lg, gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroEmpty: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primaryHover, alignItems: 'center', justifyContent: 'center' },
  heroName: { flex: 1, color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  input: { color: colors.text, backgroundColor: colors.background, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontSize: fontSize.md, textAlign: isRTL() ? 'right' : 'left' },
  notes: { minHeight: 96, textAlignVertical: 'top' },
  counter: { color: colors.textSecondary, fontSize: fontSize.xs, alignSelf: 'flex-end' },
  over: { color: colors.danger },
  cost: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  slots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  slotCell: { width: '31%', alignItems: 'center' },
  slotWrap: { borderRadius: radius.lg, borderWidth: 2, borderColor: 'transparent', padding: 2 },
  slotActive: { borderColor: colors.goldHighlight },
  emptySlot: { width: 62, height: 62, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.glowBorder, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(124,58,237,0.08)' },
  slotNo: { position: 'absolute', top: 3, start: 6, color: colors.textSecondary, fontSize: fontSize.xs },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.chip, borderRadius: radius.pill, padding: spacing.xs, paddingStart: spacing.md },
  toolbarName: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  tool: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  toolDisabled: { opacity: 0.35 },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  spares: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  spareCell: { position: 'relative' },
  spareRemove: { position: 'absolute', top: -6, end: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  spareEmpty: { width: 52, height: 52, borderColor: 'rgba(245,158,11,0.5)', backgroundColor: 'rgba(245,158,11,0.06)' },
  sub: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left', marginTop: spacing.xs },
  tierRow: { gap: spacing.xs },
  tierLabel: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.chip, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  chipText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  switchRow: { padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  switchLabel: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, textAlign: 'left' },
  issues: { backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)', padding: spacing.md, gap: 4 },
  issue: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left' },
});
