import { EQUIPMENT_SLOTS, type CosmeticItem, type CosmeticType, type EquipmentSlot } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Plus, X } from 'lucide-react-native';
import { memo, useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { RarityTag } from '@/components/cosmetics/CosmeticVisuals';
import { ErrorState } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { CategoryTabs } from '@/components/ui/CategoryTabs';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { ForgedIcon } from '@/components/ui/ForgedIcon';
import { GradientButton } from '@/components/ui/GradientButton';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import { RARITY_COLORS, cosmeticName, highlights, isEquipmentSlot, nextReward, type ItemState } from '@/domain/cosmetics/catalog';
import { CosmeticThumb } from '@/features/cosmetics/CosmeticTile';
import { useClaimCosmetic, useEquipCosmetic, usePurchaseCosmetic, useUnequipCosmetic, useWardrobe } from '@/features/cosmetics/hooks';
import { EVOLUTION_STAGES, PART_SLOTS, evolutionStage, fullStage, isPartSlot, mixLevel, withLevel, withPart, type EvolutionMix, type EvolutionStage, type MixTarget } from '@/domain/cosmetics/evolution';
import { MAX_UPGRADE } from '@/domain/cosmetics/upgrade';
import { previewToolsAllowed } from '@/lib/previewTools';
import type { PlayerLook } from '@/domain/cosmetics/look';
import { skinIcon } from '@/domain/cosmetics/pack';
import { usePlayerCosmetics } from '@/features/cosmetics/usePlayerCosmetics';
import { PackSprite } from '@/components/avatar/PackSprite';
import { PlayerFigure, figureColor } from '@/components/avatar/PlayerFigure';
import { useLocale } from '@/hooks/useLocale';
import { CosmeticsError } from '@/repositories';
import { analytics } from '@/services/analytics';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';
import { colors, fontSize, fontWeight, gradients, spacing, tactical } from '@/theme';

import { GearSprite } from '@/components/avatar/GearSprite';
import { EvolutionCard, PartIcon } from '@/components/avatar/EvolutionSprite';
import { ItemUpgradeVFX } from '@/components/avatar/ItemUpgradeVFX';
import { useLoop, useMotionAllowed } from '@/components/avatar/motion';

const FEATURED = 'featured';
type Tab = CosmeticType | typeof FEATURED;
const TABS = [FEATURED, 'skin', ...EQUIPMENT_SLOTS, 'name_style', 'nameplate', 'badge', 'banner'] as const satisfies readonly Tab[];
const STUDIO_TYPES: readonly string[] = TABS;
const LEFT: readonly EquipmentSlot[] = ['helmet', 'armor', 'weapon'];
const RIGHT: readonly EquipmentSlot[] = ['wings', 'aura', 'avatar_border'];
const STAGE_HEIGHT = 352;
const SLOT = 58;
const SKIN_CARD = 62;
const CARD_WIDTH = 66;

/** The warrior, his six slots, and everything the player can wear, try or claim. */
export function WarriorStudio() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const wardrobe = useWardrobe();
  const { stateOf } = wardrobe;
  const claim = useClaimCosmetic();
  const equip = useEquipCosmetic();
  const unequip = useUnequipCosmetic();
  const purchase = usePurchaseCosmetic();
  const setPreview = useCosmeticPreviewStore((s) => s.setPreview);
  const clearPreview = useCosmeticPreviewStore((s) => s.clearPreview);
  const look = usePlayerCosmetics();
  const { setMix, setUpgrade } = look;
  const { mix, upgrade } = look.saved;
  // Which piece the two review strips change.
  const [target, setTarget] = useState<MixTarget>('all');
  const [tab, setTab] = useState<Tab>(FEATURED);
  const [pickedId, setPicked] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);

  // Leaving the screen takes tried items off, so the profile shows what is really worn.
  useFocusEffect(
    useCallback(
      () => () => {
        clearPreview();
        setPicked(null);
        setNotice(null);
      },
      [clearPreview],
    ),
  );

  const items = useMemo(() => wardrobe.items.filter((i) => STUDIO_TYPES.includes(i.type)), [wardrobe.items]);
  const next = useMemo(() => nextReward(items, stateOf), [items, stateOf]);
  const readyCount = useMemo(() => items.filter((i) => stateOf(i).kind === 'ready').length, [items, stateOf]);
  const shown = useMemo(() => (tab === FEATURED ? highlights(items, stateOf, 6) : items.filter((i) => i.type === tab)), [items, stateOf, tab]);
  const picked = pickedId ? (items.find((i) => i.id === pickedId) ?? null) : null;
  const busy = claim.isPending || equip.isPending || unequip.isPending || purchase.isPending;

  const buzz = (good: boolean) => {
    if (Platform.OS !== 'web') void Haptics.notificationAsync(good ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  };
  const onError = (e: unknown) => {
    buzz(false);
    setNotice({ text: t(`cosmetics.errors.${e instanceof CosmeticsError ? e.code : 'network'}`), bad: true });
  };
  const stopTrying = (item: CosmeticItem) => {
    clearPreview(item.type);
    setPicked(null);
  };
  const tryOn = (item: CosmeticItem) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setNotice(null);
    // One item at a time; pressing it again puts things back.
    clearPreview();
    if (pickedId === item.id) {
      setPicked(null);
      return;
    }
    setPicked(item.id);
    setPreview(item.type, item.slug);
    analytics.track({ name: 'cosmetic_previewed', slug: item.slug, type: item.type });
  };
  const trySkin = (item: CosmeticItem | null) => {
    setNotice(null);
    setPicked(null);
    clearPreview();
    setPreview('skin', item?.slug ?? null);
  };
  const onClaim = (item: CosmeticItem) =>
    claim.mutate(item, {
      onSuccess: () => {
        buzz(true);
        setPicked(null);
        setNotice({ text: t('cosmetics.studio.claimed'), bad: false });
      },
      onError,
    });
  const act = (item: CosmeticItem, state: ItemState) => {
    if (!wardrobe.signedIn) {
      router.push('/auth/login');
      return;
    }
    if (state.kind === 'ready') onClaim(item);
    else if (state.kind === 'owned') equip.mutate(item, { onSuccess: () => stopTrying(item), onError });
    else if (state.kind === 'equipped') unequip.mutate(item, { onSuccess: () => stopTrying(item), onError });
    else if (state.kind === 'coins') {
      purchase.mutate(item, {
        onSuccess: () => {
          buzz(true);
          setNotice({ text: t('cosmetics.purchaseDone'), bad: false });
        },
        onError,
      });
    } else if (state.kind === 'shop') router.push('/cosmetics');
  };

  if (wardrobe.isPending) {
    return (
      <View style={styles.col}>
        <SkeletonBlock height={STAGE_HEIGHT} />
        <SkeletonBlock height={220} />
      </View>
    );
  }

  const panel = picked ? { item: picked, state: stateOf(picked) } : next;
  return (
    <View style={styles.col}>
      <Stage
        look={look}
        active={look.mix && target !== 'all' ? target : tab}
        onSlot={(slot) => {
          setTab(slot);
          if (look.mix && isPartSlot(slot)) setTarget(slot);
        }}
      />
      {previewToolsAllowed ? (
        <>
          <SkinPreview items={items} worn={look.loadout.skin?.id ?? null} onPick={trySkin} />
          <EvolutionPreview
            mix={mix}
            target={target}
            onTarget={setTarget}
            onChange={(next) => {
              setPicked(null);
              if (!next) setTarget('all');
              setMix(next);
            }}
          />
          <UpgradePreview level={look.mix ? mixLevel(look.mix, target) : upgrade} onChange={(n) => (look.mix ? setMix(withLevel(look.mix, target, n)) : setUpgrade(n))} />
        </>
      ) : null}

      <ChamferBox style={styles.dev} corners={tactical.goldEdge}>
        <View style={styles.head}>
          <ForgedIcon name="achievements" size={30} />
          <Text style={styles.heading} accessibilityRole="header">
            {t('cosmetics.studio.title')}
          </Text>
        </View>

        {wardrobe.failed ? (
          <ErrorState message={t('cosmetics.studio.failed')} onRetry={wardrobe.retry} />
        ) : (
          <>
            {panel ? (
              <RewardPanel item={panel.item} state={panel.state} trying={Boolean(picked)} ready={readyCount} busy={busy} signedIn={wardrobe.signedIn} onAct={act} onStop={stopTrying} />
            ) : (
              <Text style={styles.muted}>{t('cosmetics.studio.allDone')}</Text>
            )}
            {notice ? (
              <Text style={[styles.notice, { color: notice.bad ? colors.danger : colors.success }]} accessibilityLiveRegion="polite">
                {notice.text}
              </Text>
            ) : null}
            <CategoryTabs<Tab>
              tabs={TABS.map((value) => ({ value, label: value === FEATURED ? t('cosmetics.studio.featured') : t(`cosmetics.types.${value}`) }))}
              value={tab}
              onChange={setTab}
            />
            <View style={styles.grid}>
              {shown.map((item) => (
                <ItemCell key={item.id} item={item} state={stateOf(item)} picked={item.id === pickedId} name={cosmeticName(item, locale)} onPress={tryOn} />
              ))}
            </View>
          </>
        )}
      </ChamferBox>
    </View>
  );
}

/** Temporary review strip for the owner: every skin on the character at once. */
function SkinPreview({ items, worn, onPick }: { items: readonly CosmeticItem[]; worn: string | null; onPick: (item: CosmeticItem | null) => void }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const skins = items.filter((i) => i.type === 'skin');
  return (
    <ChamferBox cut={8} style={styles.preview}>
      <Text style={styles.small}>{t('cosmetics.studio.skinPreview')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        <Pressable onPress={() => onPick(null)} accessibilityRole="button" accessibilityState={{ selected: worn === null }} style={[styles.skinCard, styles.cardMine, worn === null && styles.cardOn]}>
          <Text style={styles.cardMineText}>{t('cosmetics.studio.noSkin')}</Text>
        </Pressable>
        {skins.map((s) => (
          <Pressable key={s.id} onPress={() => onPick(s)} accessibilityRole="button" accessibilityState={{ selected: s.id === worn }} accessibilityLabel={cosmeticName(s, locale)} style={[styles.skinCard, s.id === worn && styles.cardOn]}>
            <LinearGradient colors={[`${RARITY_COLORS[s.rarity].stops[1]}CC`, '#0C0D11']} style={StyleSheet.absoluteFill} />
            <GearSprite item={s} size={SKIN_CARD} />
          </Pressable>
        ))}
      </ScrollView>
    </ChamferBox>
  );
}

/** Temporary review strip for the owner: the ten stages, for the whole character or one piece. */
function EvolutionPreview({ mix, target, onTarget, onChange }: { mix: EvolutionMix | null; target: MixTarget; onTarget: (t: MixTarget) => void; onChange: (m: EvolutionMix | null) => void }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const single = mix && target !== 'all' ? target : null;
  // A mix of pieces is no single stage, so no card is marked for the whole character.
  const whole = mix && PART_SLOTS.every((slot) => mix.parts[slot] === fullStage(mix.look).parts[slot]) ? mix.look : undefined;
  const stage = !mix ? null : single ? mix.parts[single] : whole;
  const pick = (n: number | null) => onChange(mix && single ? withPart(mix, single, n) : n === null ? null : fullStage(n, mix));
  return (
    <ChamferBox cut={8} style={styles.preview}>
      <Text style={styles.small}>{t('cosmetics.evolution.preview')}</Text>
      {mix ? (
        <View style={styles.targets}>
          {(['all', ...PART_SLOTS] as const).map((value) => (
            <Pressable key={value} onPress={() => onTarget(value)} accessibilityRole="button" accessibilityState={{ selected: value === target }} style={[styles.target, value === target && styles.stepOn]}>
              <Text style={[styles.targetText, value === target && styles.stepTextOn]} numberOfLines={1}>
                {value === 'all' ? t('cosmetics.evolution.all') : t(`cosmetics.slots.${value}`)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        <Pressable onPress={() => pick(null)} accessibilityRole="button" accessibilityState={{ selected: stage === null }} style={[styles.card, styles.cardMine, stage === null && styles.cardOn]}>
          <Text style={styles.cardMineText}>{single ? t('cosmetics.evolution.none') : t('cosmetics.evolution.mine')}</Text>
        </Pressable>
        {EVOLUTION_STAGES.filter((s) => single !== 'wings' || s.hasWings).map((s) => (
          <Pressable
            key={s.stage}
            onPress={() => pick(s.stage)}
            accessibilityRole="button"
            accessibilityState={{ selected: s.stage === stage }}
            accessibilityLabel={`${t('cosmetics.evolution.stage', { n: s.stage })}: ${locale === 'ar' ? s.nameAr : s.nameEn}`}
            style={[styles.card, s.stage === stage && styles.cardOn]}
          >
            {single ? (
              <View style={styles.cardPart}>
                <PartIcon stage={s.stage} slot={single} size={CARD_WIDTH} />
              </View>
            ) : (
              <EvolutionCard stage={s.stage} width={CARD_WIDTH} />
            )}
            {/* Covers the "combat power" painted on the card: the app counts its own. */}
            <View style={[styles.cardLabel, { borderTopColor: s.colors.primary }]}>
              <Text numeric style={[styles.cardCode, { color: s.text }]}>
                {s.stage} · {s.code}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </ChamferBox>
  );
}

/** Temporary review strip for the owner: the look of +0 to +10. */
function UpgradePreview({ level, onChange }: { level: number; onChange: (n: number) => void }) {
  const { t } = useTranslation();
  return (
    <ChamferBox cut={8} style={styles.preview}>
      <Text style={styles.small}>{t('cosmetics.studio.upgradePreview')}</Text>
      <View style={styles.previewRow}>
        {Array.from({ length: MAX_UPGRADE + 1 }, (_, n) => (
          <Pressable key={n} onPress={() => onChange(n)} hitSlop={{ top: 6, bottom: 6 }} accessibilityRole="button" accessibilityState={{ selected: n === level }} accessibilityLabel={`+${n}`} style={[styles.step, n === level && styles.stepOn]}>
            <Text numeric style={[styles.stepText, n === level && styles.stepTextOn]}>
              {n === 0 ? '0' : `+${n}`}
            </Text>
          </Pressable>
        ))}
      </View>
    </ChamferBox>
  );
}

/** Stage with three slots on each side, joined to the figure by thin lines. */
function Stage({ look, active, onSlot }: { look: PlayerLook; active: Tab; onSlot: (slot: EquipmentSlot) => void }) {
  const { figure: loadout, mix, level: upgrade } = look;
  const skin = loadout.skin;
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [w, setW] = useState(0);
  const figure = Math.min(250, w * 0.68);
  const evolution = evolutionStage(mix?.look ?? null);
  // Each piece shows the colours of the stage it comes from.
  const stageOf = (slot: EquipmentSlot) => (mix && isPartSlot(slot) ? evolutionStage(mix.parts[slot]) : evolution);
  const levelOf = (slot: EquipmentSlot) => (mix && isPartSlot(slot) ? mixLevel(mix, slot) : upgrade);
  const name = evolution ? `${t('cosmetics.evolution.stage', { n: evolution.stage })} · ${locale === 'ar' ? evolution.nameAr : evolution.nameEn}` : skin ? cosmeticName(skin, locale) : null;
  // A skin brings its own pieces; one it does not have is an empty slot, not the gear hidden under it.
  const itemOf = (slot: EquipmentSlot) => (skin && isPartSlot(slot) ? (skinIcon(skin.previewConfig.art, slot) ? skin : undefined) : loadout[slot]);
  const rowY = (i: number) => 44 + i * 106;
  const colorOf = (slot: EquipmentSlot) => {
    const item = itemOf(slot);
    return item ? (stageOf(slot)?.colors.primary ?? RARITY_COLORS[item.rarity].stops[0]) : tactical.steelLight;
  };
  const line = (slot: EquipmentSlot, i: number, right: boolean) => {
    const start = SLOT + 16;
    const end = w * 0.5 - 46 + (i === 2 ? 14 : 0);
    const y2 = rowY(i) + [26, 0, -18][i]!;
    const x = (v: number) => (right ? w - v : v);
    return (
      <Svg key={slot} width={w} height={STAGE_HEIGHT} style={StyleSheet.absoluteFill}>
        <Polyline points={`${x(start)},${rowY(i)} ${x(start + 22)},${rowY(i)} ${x(end)},${y2}`} fill="none" stroke={colorOf(slot)} strokeOpacity={0.75} strokeWidth={1.3} />
        <Circle cx={x(end)} cy={y2} r={3} fill={colorOf(slot)} />
      </Svg>
    );
  };
  const column = (slots: readonly EquipmentSlot[], side: { left: number } | { right: number }) => (
    <View style={[styles.slots, side]}>
      {slots.map((slot) => (
        <SlotButton key={slot} slot={slot} item={itemOf(slot)} evolution={stageOf(slot)} upgrade={levelOf(slot)} active={active === slot} label={t(`cosmetics.slots.${slot}`)} onPress={onSlot} />
      ))}
    </View>
  );
  return (
    <ChamferBox corners={evolution?.colors.primary ?? colors.primary} fill={evolution ? [evolution.colors.bg, '#0C0B14', '#09090F'] : ['#17122B', '#0E0C18', '#09090F']} stroke={evolution?.colors.secondary ?? '#4C2A8C'} style={styles.stage}>
      {/* Fixed left-to-right, so the lines and slots match the figure in both languages. */}
      <View style={styles.stageInner} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? (
          <>
            <View style={[styles.figure, { left: (w - figure) / 2 }]}>
              <PlayerFigure look={look} width={figure} label={name ?? t('cosmetics.studio.stage')} />
            </View>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              {LEFT.map((s, i) => line(s, i, false))}
              {RIGHT.map((s, i) => line(s, i, true))}
            </View>
            {name ? (
              <Text style={[styles.stageName, { color: evolution?.text ?? figureColor(look) }]} numberOfLines={1}>
                {name}
              </Text>
            ) : null}
            {column(LEFT, { left: 8 })}
            {column(RIGHT, { right: 8 })}
          </>
        ) : null}
      </View>
    </ChamferBox>
  );
}

function SlotButton({ slot, item, evolution, upgrade, active, label, onPress }: { slot: EquipmentSlot; item?: CosmeticItem; evolution: EvolutionStage | null; upgrade: number; active: boolean; label: string; onPress: (s: EquipmentSlot) => void }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const worn = item ? `${cosmeticName(item, locale)}, ${t(`cosmetics.rarity.${item.rarity}`)}` : t('cosmetics.studio.empty');
  const tag = evolution ? <Text numeric style={[styles.slotCode, { color: evolution.text }]}>{evolution.code}</Text> : item ? <RarityTag rarity={item.rarity} /> : null;
  return (
    <Pressable onPress={() => onPress(slot)} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${label}: ${worn}`} style={({ pressed }) => [styles.slot, pressed && styles.pressed]}>
      <ItemUpgradeVFX level={item ? upgrade : 0} color={item ? (evolution?.colors.primary ?? RARITY_COLORS[item.rarity].stops[0]) : tactical.steel} width={SLOT} height={SLOT}>
        <GearBox item={item} slot={slot} size={SLOT} active={active} evolution={evolution} />
      </ItemUpgradeVFX>
      <Text style={styles.slotLabel} numberOfLines={1}>
        {label}
      </Text>
      {item ? <View>{tag}</View> : <Text style={styles.slotEmpty}>{t('cosmetics.studio.empty')}</Text>}
    </Pressable>
  );
}

/** Rarity-coloured box round an item. High rarities breathe. */
const GearBox = memo(function GearBox({ item, slot, size, active = false, dim = false, evolution = null }: { item?: CosmeticItem; slot?: EquipmentSlot; size: number; active?: boolean; dim?: boolean; evolution?: EvolutionStage | null }) {
  const palette = !item ? null : evolution ? { stops: [evolution.colors.primary, evolution.colors.secondary] as const } : RARITY_COLORS[item.rarity];
  const part = evolution && item && isPartSlot(item.type) ? item.type : null;
  const icon = item?.type === 'skin' && slot ? skinIcon(item.previewConfig.art, slot) : null;
  const shines = item?.rarity === 'sssr' || item?.rarity === 'mythic';
  const swing = useLoop(1500, useMotionAllowed() && shines, true);
  const glow = useAnimatedStyle(() => ({ opacity: 0.35 + swing.value * 0.65 }));
  return (
    <View style={[styles.box, { width: size, height: size, borderColor: active ? colors.goldHighlight : (palette?.stops[0] ?? tactical.steel) }, dim && styles.dim]}>
      {palette ? <LinearGradient colors={[`${palette.stops[1]}CC`, '#0C0D11']} style={StyleSheet.absoluteFill} /> : null}
      {part && evolution ? <PartIcon stage={evolution.stage} slot={part} size={size - 6} /> : null}
      {shines && palette ? <Animated.View style={[StyleSheet.absoluteFill, { boxShadow: `inset 0px 0px 14px ${palette.stops[0]}` }, glow]} /> : null}
      {icon ? <PackSprite art={icon} width={size - 3} height={size - 3} /> : null}
      {part || icon ? null : item ? <Fit type={item.type} size={size - 6} item={item} /> : <Plus size={18} color={tactical.steelLight} />}
    </View>
  );
});

/** Shop thumbnails have their own sizes; scale them to the box. */
function Fit({ item, size, type }: { item: CosmeticItem; size: number; type: CosmeticType }) {
  const natural = isEquipmentSlot(type) || type === 'skin' ? 88 : type === 'name_style' ? 96 : type === 'badge' ? 62 : 124;
  return (
    <View style={{ transform: [{ scale: size / natural }] }}>
      <CosmeticThumb item={item} />
    </View>
  );
}

function RewardPanel({ item, state, trying, ready, busy, signedIn, onAct, onStop }: {
  item: CosmeticItem;
  state: ItemState;
  trying: boolean;
  ready: number;
  busy: boolean;
  signedIn: boolean;
  onAct: (item: CosmeticItem, state: ItemState) => void;
  onStop: (item: CosmeticItem) => void;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const goal = state.kind === 'locked' ? { have: state.have, need: state.need, text: t(`cosmetics.unlock.${state.by}`) } : state.kind === 'coins' ? { have: state.have, need: state.price, text: 'Coins' } : null;
  const label = !signedIn
    ? t('cosmetics.studio.signIn')
    : state.kind === 'owned'
      ? t('cosmetics.studio.equip')
      : state.kind === 'equipped'
        ? t('cosmetics.studio.unequip')
        : state.kind === 'coins'
          ? t('cosmetics.studio.buy', { price: state.price.toLocaleString('en-US') })
          : state.kind === 'shop'
            ? t('cosmetics.studio.toShop')
            : t('cosmetics.studio.claim');
  const blocked = signedIn && (state.kind === 'locked' || (state.kind === 'coins' && state.have < state.price));
  const share = goal ? Math.min(1, goal.have / goal.need) : 1;
  return (
    <LinearGradient colors={['#33260F', '#17140F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.panel}>
      <View style={styles.panelRow}>
        <GearBox item={item} size={54} />
        <View style={styles.flex}>
          <Text style={styles.small} numberOfLines={1}>
            {trying ? t('cosmetics.studio.trying') : ready > 0 ? t('cosmetics.studio.ready', { count: ready }) : t('cosmetics.studio.nextTitle')}
          </Text>
          <View style={styles.nameRow}>
            <Text style={styles.itemName} numberOfLines={1}>
              {cosmeticName(item, locale)}
            </Text>
            <RarityTag rarity={item.rarity} />
          </View>
        </View>
        {trying ? (
          <Pressable onPress={() => onStop(item)} accessibilityRole="button" accessibilityLabel={t('cosmetics.studio.stop')} hitSlop={10} style={styles.close}>
            <X size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.panelRow}>
        <View style={styles.flex}>
          {goal ? (
            <View style={styles.goalRow}>
              <Text style={styles.small}>{goal.text}</Text>
              <Text numeric style={styles.goalValue}>
                {goal.have.toLocaleString('en-US')} / {goal.need.toLocaleString('en-US')}
              </Text>
            </View>
          ) : null}
          <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}>
            <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(2, share * 100)}%` }]} />
          </View>
        </View>
        <GradientButton label={label} variant={state.kind === 'equipped' || blocked ? 'ghost' : 'gold'} onPress={() => onAct(item, state)} disabled={busy || blocked} />
      </View>
    </LinearGradient>
  );
}

const ItemCell = memo(function ItemCell({ item, state, picked, name, onPress }: { item: CosmeticItem; state: ItemState; picked: boolean; name: string; onPress: (i: CosmeticItem) => void }) {
  const { t } = useTranslation();
  const [text, tone] =
    state.kind === 'equipped'
      ? [t('cosmetics.studio.stateEquipped'), colors.success]
      : state.kind === 'owned'
        ? [t('cosmetics.studio.stateOwned'), '#C4B5FD']
        : state.kind === 'ready'
          ? [t('cosmetics.studio.stateReady'), colors.goldHighlight]
          : state.kind === 'locked'
            ? [`${state.have.toLocaleString('en-US')} / ${state.need.toLocaleString('en-US')}`, colors.textSecondary]
            : state.kind === 'coins'
              ? [t('cosmetics.studio.buy', { price: state.price.toLocaleString('en-US') }), colors.goldHighlight]
              : [t('cosmetics.studio.toShop'), colors.textSecondary];
  const away = state.kind === 'locked' || state.kind === 'coins' || state.kind === 'shop';
  return (
    <Pressable
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      accessibilityLabel={`${name}, ${t(`cosmetics.rarity.${item.rarity}`)}, ${text}`}
      style={({ pressed }) => [styles.cell, picked && styles.cellPicked, state.kind === 'ready' && styles.cellReady, pressed && styles.pressed]}
    >
      <GearBox item={item} size={60} dim={away} />
      <Text style={styles.cellName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[styles.cellRarity, { color: RARITY_COLORS[item.rarity].text }]} numberOfLines={1}>
        {t(`cosmetics.rarity.${item.rarity}`)}
      </Text>
      <View style={[styles.state, { borderColor: `${tone}88`, backgroundColor: `${tone}1A` }]}>
        <Text style={[styles.stateText, { color: tone }]} numberOfLines={1}>
          {text}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  col: { gap: spacing.lg },
  pressed: { opacity: 0.82 },
  stage: { overflow: 'hidden' },
  stageInner: { height: STAGE_HEIGHT, direction: 'ltr' },
  figure: { position: 'absolute', top: 30 },
  slots: { position: 'absolute', top: 14, gap: 8 },
  slot: { width: SLOT + 8, height: 98, alignItems: 'center', gap: 1 },
  slotLabel: { color: colors.text, fontSize: 11, lineHeight: 17, fontWeight: fontWeight.bold, textAlign: 'center' },
  slotEmpty: { color: colors.textSecondary, fontSize: 10, lineHeight: 16 },
  slotCode: { fontSize: fontSize.xs, lineHeight: 16, fontWeight: fontWeight.bold },
  box: { borderWidth: 1.5, borderRadius: 4, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0C0D11' },
  dim: { opacity: 0.72 },
  preview: { padding: spacing.md, gap: spacing.sm },
  previewRow: { flexDirection: 'row', gap: 3, direction: 'ltr' },
  cards: { gap: 6 },
  card: { width: CARD_WIDTH + 4, height: Math.round((CARD_WIDTH * 280) / 168) + 4, borderWidth: 2, borderColor: tactical.steel, borderRadius: 4, overflow: 'hidden' },
  skinCard: { width: SKIN_CARD + 4, height: 92, borderWidth: 2, borderColor: tactical.steel, borderRadius: 4, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cardPart: { height: (CARD_WIDTH * 280) / 168 - 24, justifyContent: 'center' },
  targets: { flexDirection: 'row', gap: 4 },
  target: { flex: 1, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tactical.steel, borderRadius: 3 },
  targetText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  cardOn: { borderColor: colors.goldHighlight },
  cardMine: { alignItems: 'center', justifyContent: 'center', padding: 4, backgroundColor: tactical.gunmetal },
  cardMineText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'center' },
  cardLabel: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0C0D11', borderTopWidth: 1 },
  cardCode: { fontSize: fontSize.xs, lineHeight: 18, fontWeight: fontWeight.bold },
  stageName: { position: 'absolute', top: 6, left: SLOT + 16, right: SLOT + 16, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'center' },
  step: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tactical.steel, borderRadius: 3 },
  stepOn: { backgroundColor: colors.goldHighlight, borderColor: colors.goldHighlight },
  stepText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  stepTextOn: { color: colors.background },
  dev: { padding: spacing.md, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heading: { flex: 1, color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  notice: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  panel: { borderRadius: 4, borderWidth: 1, borderColor: '#6B4E16', padding: spacing.md, gap: spacing.md },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  small: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemName: { flexShrink: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  goalValue: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  track: { height: 8, borderRadius: 4, backgroundColor: '#2A2B33', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { flexBasis: '30%', flexGrow: 1, maxWidth: '33%', alignItems: 'center', gap: 2, padding: spacing.sm, borderRadius: 4, borderWidth: 1, borderColor: tactical.steel, backgroundColor: tactical.gunmetal },
  cellPicked: { borderColor: colors.goldHighlight, backgroundColor: '#221C10' },
  cellReady: { borderColor: tactical.goldEdge },
  cellName: { color: colors.text, fontSize: fontSize.xs, lineHeight: 18, fontWeight: fontWeight.bold, textAlign: 'center' },
  cellRarity: { fontSize: 10, lineHeight: 15, fontWeight: fontWeight.bold, textAlign: 'center' },
  state: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 3, paddingHorizontal: 4, alignItems: 'center' },
  stateText: { fontSize: 11, lineHeight: 18, fontWeight: fontWeight.bold, textAlign: 'center' },
});
