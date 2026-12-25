import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Bell, Coins, ScrollText, Settings, Swords, UserRound, type LucideIcon } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { homeLobbyArt } from '@/assets/uiArt';
import { STAGE_FEET, STAGE_RATIO } from '@/components/avatar/AvatarStage';
import { useLoop, useMotionAllowed } from '@/components/avatar/motion';
import { LiveSkinStage } from '@/components/avatar/LiveSkinStage';
import { Nameplate } from '@/components/avatar/Nameplate';
import { PlayerFigure } from '@/components/avatar/PlayerFigure';
import { StyledName } from '@/components/avatar/StyledName';
import { AvatarFrame } from '@/components/cosmetics/AvatarFrame';
import { CosmeticBadge } from '@/components/cosmetics/CosmeticVisuals';
import { Text } from '@/components/ui/AppText';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { SkeletonBlock } from '@/components/ui/Skeleton';
import type { Loadout } from '@/domain/cosmetics/catalog';
import type { PlayerLook } from '@/domain/cosmetics/look';
import { lobbyLayout } from '@/domain/home/lobby';
import { useMyProfile } from '@/features/account/hooks';
import { useWallet } from '@/features/cosmetics/hooks';
import { usePlayerCosmetics } from '@/features/cosmetics/usePlayerCosmetics';
import { useUnreadNotificationCount } from '@/features/home/hooks';
import { useMyPlayerCard } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { edges } from '@/lib/rtl';
import { colors, fontSize, fontWeight, gradients, lobby, spacing, tactical } from '@/theme';

import { GlassBox } from './NeonFrame';

/** The name plate's width in the header: beside the picture and the three buttons on a 360-point phone. */
const PLATE = 116;

const go = (href: string) => () => router.push(href as Href);

/** The arena with the player's own character on its platform. The top part of Home. */
export function LobbyStage() {
  const isAr = useLocale().locale === 'ar';
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const at = lobbyLayout(width, height, insets.top);
  const look = usePlayerCosmetics();
  // The feet are a little above the bottom of the character's own box.
  const figureHeight = at.figure / (1 - STAGE_FEET);
  const figureWidth = figureHeight / STAGE_RATIO;
  return (
    <View style={[styles.stage, { height: at.height }]}>
      {/* The platform is on the right of the picture; English is mirrored, so the picture is too. */}
      <View style={[styles.abs, edges({ end: at.picture.end }), { top: at.picture.top, width: at.picture.width, height: at.picture.height }, !isAr && styles.mirror]}>
        <Image source={homeLobbyArt.stadium} style={styles.fill} contentFit="fill" accessible={false} />
      </View>
      <LinearGradient colors={[lobby.sky, 'rgba(14,11,34,0.55)', 'rgba(14,11,34,0)']} locations={[0, 0.5, 1]} style={[styles.shade, { top: 0, height: Math.max(at.picture.top, 0) + 90 }]} pointerEvents="none" />
      <LinearGradient colors={gradients.fadeToBackground} style={[styles.shade, { bottom: -1, height: Math.round(at.height * 0.24) }]} pointerEvents="none" />
      {look.live !== null ? (
        <Pressable onPress={go('/profile')} accessibilityRole="button" accessibilityLabel={isAr ? 'شخصيتك. افتح حسابي' : 'Your character. Open my profile'} style={[styles.abs, { left: 0, right: 0, bottom: 0, top: insets.top + 40 }]}>
          <LiveSkinStage videoUrl={look.live} posterImage={<PlayerFigure look={look} width={figureWidth} circle={false} />} />
        </Pressable>
      ) : look.isPending ? null : (
        <View style={[styles.abs, { ...edges({ start: at.feet.start - figureWidth / 2 }), top: at.feet.top - at.figure, width: figureWidth, height: figureHeight }]}>
          <Character mix={look.mix} figure={look.figure} level={look.level} width={figureWidth} label={isAr ? 'شخصيتك. افتح حسابي' : 'Your character. Open my profile'} />
        </View>
      )}
      <Header top={insets.top + spacing.sm} loadout={look.card} />
      <View style={[styles.abs, styles.actions, edges({ end: spacing.md }), { top: insets.top + 92 }]}>
        <StageButton icon={Swords} label={isAr ? 'تطوير الشخصية' : 'Upgrade'} onPress={go('/profile')} />
        <StageButton icon={ScrollText} label={isAr ? 'المهام اليومية' : 'Daily missions'} onPress={go('/missions')} />
      </View>
    </View>
  );
}

/** Breathes and floats on the platform; the shadow under him answers the float. */
const Character = memo(function Character({ mix, figure, level, width, label }: Pick<PlayerLook, 'mix' | 'figure' | 'level'> & { width: number; label: string }) {
  const float = useLoop(2300, useMotionAllowed(), true);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: -float.value * 5 }, { scaleY: 1 + float.value * 0.012 }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.6 - float.value * 0.2, transform: [{ scaleX: 1 - float.value * 0.1 }] }));
  return (
    <Pressable onPress={go('/profile')} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.fill, pressed && styles.pressed]}>
      <Animated.View style={[styles.shadow, { left: width * 0.28, width: width * 0.44, bottom: width * STAGE_RATIO * STAGE_FEET - 7 }, shadow]} />
      <Animated.View style={[styles.body, body]}>
        <PlayerFigure look={{ mix, figure, level }} width={width} circle={false} />
      </Animated.View>
    </Pressable>
  );
});

/** Brand, player and frame on one side; Coins, notifications and settings on the other. */
function Header({ top, loadout }: { top: number; loadout: Loadout }) {
  const isAr = useLocale().locale === 'ar';
  const { userId, ready } = useAuthSession();
  const { card } = useMyPlayerCard();
  const profile = useMyProfile();
  const wallet = useWallet();
  const unread = useUnreadNotificationCount().data ?? 0;
  const guest = ready && !userId;
  const name = card.data?.displayName ?? profile.data?.displayName;
  const border = loadout.avatar_border;
  const photo = guest ? (
    <LinearGradient colors={gradients.accent} style={styles.guestFace}>
      <UserRound size={22} color={colors.goldHighlight} />
    </LinearGradient>
  ) : (
    <PlayerAvatar name={name ?? ''} path={profile.data?.avatarPath} size={44} ring={[tactical.goldBright, colors.gold, '#B45309']} />
  );
  return (
    <View style={[styles.abs, styles.header, { top }]}>
      <Pressable onPress={go(guest ? '/auth/login' : '/profile')} accessibilityRole="button" accessibilityLabel={guest ? (isAr ? 'سجّل دخول' : 'Sign in') : `${name ?? ''}, ${isAr ? 'حسابي' : 'my profile'}`} style={({ pressed }) => [styles.identity, pressed && styles.pressed]}>
        {!guest && border ? (
          <AvatarFrame size={38} config={border.previewConfig} slug={border.slug} rarity={border.rarity}>
            {photo}
          </AvatarFrame>
        ) : (
          photo
        )}
        {!guest && card.data ? (
          <View style={[styles.levelTag, edges({ start: 0 }), { width: border ? 52 : 44 }]} pointerEvents="none">
            <Text numeric style={styles.level}>{`LV ${card.data.level}`}</Text>
          </View>
        ) : null}
        <View style={styles.plate}>
          <View style={styles.playerRow}>
            <Text style={[styles.brand, styles.shrink]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
              MOBA PRO
            </Text>
            {guest || !loadout.badge ? null : <CosmeticBadge item={loadout.badge} size={24} />}
          </View>
          {guest ? (
            <Text style={styles.player} numberOfLines={1}>{isAr ? 'سجّل دخول' : 'Sign in'}</Text>
          ) : name ? (
            <View style={styles.playerRow}>
              <Nameplate item={loadout.nameplate} width={PLATE}>
                <StyledName name={name} item={loadout.name_style} style={styles.player} />
              </Nameplate>
            </View>
          ) : (
            <SkeletonBlock width={76} height={14} />
          )}
        </View>
      </Pressable>
      <HudButton icon={Settings} label={isAr ? 'الإعدادات' : 'Settings'} onPress={go('/settings')} />
      <HudButton icon={Bell} gold label={isAr ? `الإشعارات، ${unread} جديد` : `Notifications, ${unread} new`} count={unread} onPress={go('/notifications')} />
      <Pressable onPress={go(guest ? '/auth/login' : '/cosmetics')} hitSlop={5} accessibilityRole="button" accessibilityLabel={isAr ? `رصيدك ${wallet.data?.coinsBalance ?? 0} كوين. افتح متجر الستايل` : `${wallet.data?.coinsBalance ?? 0} Coins. Open the style shop`} style={({ pressed }) => pressed && styles.pressed}>
        <GlassBox tone="gold" cut={7} style={styles.coins}>
          <View><Coins size={18} color={colors.goldHighlight} /></View>
          <Text numeric style={styles.coinsText}>{guest ? '0' : (wallet.data?.coinsBalance.toLocaleString('en-US') ?? '—')}</Text>
        </GlassBox>
      </Pressable>
    </View>
  );
}

function HudButton({ icon: Icon, label, count = 0, gold = false, onPress }: { icon: LucideIcon; label: string; count?: number; gold?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={5} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => pressed && styles.pressed}>
      <GlassBox cut={7} style={styles.hud}>
        <View><Icon size={19} color={gold ? colors.goldHighlight : '#CBD5E1'} /></View>
      </GlassBox>
      {count > 0 ? (
        <View style={[styles.count, edges({ end: -4 })]}>
          <Text numeric style={styles.countText}>{count > 9 ? '9+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function StageButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => pressed && styles.pressed}>
      <GlassBox cut={10} style={styles.action}>
        <View><Icon size={18} color={colors.goldHighlight} /></View>
        <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
      </GlassBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden', backgroundColor: colors.background },
  abs: { position: 'absolute' },
  shade: { position: 'absolute', left: 0, right: 0 },
  mirror: { transform: [{ scaleX: -1 }] },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.8 },
  body: { transformOrigin: 'bottom' },
  shadow: { position: 'absolute', height: 14, borderRadius: 40, backgroundColor: 'rgba(9,9,15,0.75)' },
  header: { start: spacing.md, end: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  guestFace: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: tactical.goldEdge },
  plate: { flex: 1 },
  brand: { color: tactical.goldBright, fontSize: 16, lineHeight: 22, fontWeight: fontWeight.black, textAlign: 'left', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 6 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  player: { color: colors.text, fontSize: 13, lineHeight: 25, fontWeight: fontWeight.bold, textAlign: 'left' },
  // Hangs from the picture, so a long name keeps its room.
  levelTag: { position: 'absolute', bottom: -8, alignItems: 'center' },
  level: { paddingHorizontal: 6, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.primary, color: colors.text, fontSize: 11, lineHeight: 15, fontWeight: fontWeight.black },
  hud: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: -4, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 3, backgroundColor: tactical.live, alignItems: 'center', justifyContent: 'center' },
  countText: { color: colors.text, fontSize: 11, lineHeight: 14, fontWeight: fontWeight.black },
  coins: { height: 38, minWidth: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
  coinsText: { color: tactical.goldBright, fontSize: 16, fontWeight: fontWeight.black },
  actions: { gap: spacing.md },
  action: { width: 132, height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 9 },
  actionText: { flexShrink: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
