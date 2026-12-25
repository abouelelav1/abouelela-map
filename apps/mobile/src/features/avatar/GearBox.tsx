import type { CosmeticItem, CosmeticType, EquipmentSlot } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { Plus } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { PartIcon } from '@/components/avatar/EvolutionSprite';
import { useLoop, useMotionAllowed } from '@/components/avatar/motion';
import { PackSprite } from '@/components/avatar/PackSprite';
import { isOrnate } from '@/domain/cosmetics/frameFit';
import { RARITY_COLORS, isEquipmentSlot } from '@/domain/cosmetics/catalog';
import { isPartSlot, type EvolutionStage } from '@/domain/cosmetics/evolution';
import { skinIcon } from '@/domain/cosmetics/pack';
import { CosmeticThumb } from '@/features/cosmetics/CosmeticTile';
import { colors, tactical } from '@/theme';

/** Rarity-coloured box round an item. High rarities breathe. */
export const GearBox = memo(function GearBox({ item, slot, size, active = false, dim = false, still = false, evolution = null }: { item?: CosmeticItem; slot?: EquipmentSlot; size: number; active?: boolean; dim?: boolean; /** No breathing light: for rows of many boxes. */ still?: boolean; evolution?: EvolutionStage | null }) {
  const palette = !item ? null : evolution ? { stops: [evolution.colors.primary, evolution.colors.secondary] as const } : RARITY_COLORS[item.rarity];
  const part = evolution && item && isPartSlot(item.type) ? item.type : null;
  const icon = item?.type === 'skin' && slot ? skinIcon(item.previewConfig.art, slot) : null;
  const shines = item?.rarity === 'sssr' || item?.rarity === 'mythic';
  const swing = useLoop(1500, useMotionAllowed() && shines && !still, true);
  const glow = useAnimatedStyle(() => ({ opacity: 0.35 + swing.value * 0.65 }));
  return (
    <View style={[styles.box, { width: size, height: size, borderColor: active ? colors.goldHighlight : (palette?.stops[0] ?? tactical.steel) }, dim && styles.dim]}>
      {palette ? <LinearGradient colors={[`${palette.stops[1]}CC`, '#0C0D11']} style={StyleSheet.absoluteFill} /> : null}
      {part && evolution ? <PartIcon stage={evolution.stage} slot={part} size={size - 6} /> : null}
      {shines && palette ? <Animated.View style={[StyleSheet.absoluteFill, { boxShadow: `inset 0px 0px 14px ${palette.stops[0]}` }, still ? null : glow]} /> : null}
      {icon ? <PackSprite art={icon} width={size - 3} height={size - 3} /> : null}
      {part || icon ? null : item ? <Fit type={item.type} size={size - 6} item={item} /> : <Plus size={18} color={tactical.steelLight} />}
    </View>
  );
});

/** Shop thumbnails have their own sizes; scale them to the box. */
function Fit({ item, size, type }: { item: CosmeticItem; size: number; type: CosmeticType }) {
  const natural = isOrnate(item.previewConfig.art) ? 102 : isEquipmentSlot(type) || type === 'skin' ? 88 : type === 'name_style' ? 96 : type === 'badge' ? 62 : 124;
  return (
    <View style={{ transform: [{ scale: size / natural }] }}>
      <CosmeticThumb item={item} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1.5, borderRadius: 4, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0C0D11' },
  dim: { opacity: 0.72 },
});
