import { Image } from 'expo-image';
import { Camera, UserRound } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Nameplate } from '@/components/avatar/Nameplate';
import { StyledName } from '@/components/avatar/StyledName';
import { Text } from '@/components/ui/AppText';
import type { CosmeticRarity } from '@abouelela/shared';
import type { Loadout } from '@/domain/cosmetics/catalog';
import { absoluteFillObject, colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { AvatarFrame } from './AvatarFrame';
import { BannerArt, CosmeticBadge, RarityTag, ThemeBackdrop, TitlePlate } from './CosmeticVisuals';

interface PlayerCardProps {
  displayName: string;
  subtitle?: string;
  loadout: Loadout;
  /** Highlights that the card shows try-on items that are not owned yet. */
  previewLabel?: string | null;
  initials?: string;
  /** Public URL of the player's photo. */
  avatarUri?: string | null;
  /** Makes the avatar tappable (change photo) and shows a camera badge. */
  onAvatarPress?: () => void;
  avatarBusy?: boolean;
  avatarA11yLabel?: string;
  /** The warrior's rank, beside the name. */
  tier?: CosmeticRarity;
  /** Gold line under the name. */
  power?: string;
}

/** Profile hero card rendering the full cosmetic loadout: theme, banner, frame, title, badges. */
export function PlayerCard({ displayName, subtitle, loadout, previewLabel, initials, avatarUri, onAvatarPress, avatarBusy, avatarA11yLabel, tier, power }: PlayerCardProps) {
  const badge = loadout.badge;
  // Moving covers fill the whole card; still banners keep their strip.
  const living = Boolean(loadout.banner?.previewConfig.particles);
  return (
    <View style={[styles.card, { borderColor: loadout.profile_theme?.previewConfig.glow ? `${loadout.profile_theme.previewConfig.glow}88` : colors.glowBorder }]}>
      <ThemeBackdrop config={loadout.profile_theme?.previewConfig} slug={loadout.profile_theme?.slug} />
      {living ? <BannerArt config={loadout.banner?.previewConfig} slug={loadout.banner?.slug} height={0} /> : null}
      <View style={styles.banner}>
        {living ? null : <BannerArt config={loadout.banner?.previewConfig} slug={loadout.banner?.slug} height={86} />}
        {previewLabel ? (
          <View style={styles.previewTag}>
            <Text style={styles.previewText}>{previewLabel}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Pressable
          style={styles.avatarWrap}
          onPress={onAvatarPress}
          disabled={!onAvatarPress || avatarBusy}
          accessibilityRole={onAvatarPress ? 'button' : undefined}
          accessibilityLabel={avatarA11yLabel}
        >
          <AvatarFrame size={84} config={loadout.avatar_border?.previewConfig} slug={loadout.avatar_border?.slug} rarity={loadout.avatar_border?.rarity}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.photo} contentFit="cover" transition={200} accessible={false} />
            ) : initials ? (
              <Text numeric={!/[\u0600-\u06FF]/.test(initials)} style={styles.initials}>
                {initials}
              </Text>
            ) : (
              <UserRound size={40} color={colors.textSecondary} />
            )}
            {avatarBusy ? (
              <View style={styles.busy}>
                <ActivityIndicator color={colors.goldHighlight} />
              </View>
            ) : null}
          </AvatarFrame>
          {onAvatarPress ? (
            <View style={styles.camera} pointerEvents="none">
              <Camera size={14} color={colors.background} />
            </View>
          ) : null}
        </Pressable>
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Nameplate item={loadout.nameplate} width={badge ? 158 : 190}>
              <StyledName name={displayName} item={loadout.name_style} style={loadout.nameplate ? styles.plated : undefined} />
            </Nameplate>
            {badge ? <CosmeticBadge item={badge} size={28} /> : null}
            {tier ? <RarityTag rarity={tier} /> : null}
          </View>
          {loadout.title ? <TitlePlate item={loadout.title} /> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {power ? <Text style={styles.power}>{power}</Text> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden', backgroundColor: colors.surface },
  banner: { height: 86, overflow: 'hidden' },
  previewTag: {
    position: 'absolute',
    top: spacing.sm,
    end: spacing.sm,
    backgroundColor: 'rgba(9,9,15,0.75)',
    borderColor: colors.goldHighlight,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  previewText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  body: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, marginTop: -48 },
  avatarWrap: { marginStart: -12 },
  identity: { flex: 1, gap: spacing.xs, paddingBottom: spacing.sm },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  plated: { fontSize: fontSize.md, textAlign: 'center' },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  power: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  initials: { color: colors.text, fontSize: 30, fontWeight: fontWeight.bold },
  photo: { width: '100%', height: '100%' },
  busy: { ...absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(9,9,15,0.55)' },
  camera: {
    position: 'absolute',
    bottom: 14,
    end: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldHighlight,
    borderWidth: 2,
    borderColor: colors.background,
  },
});
