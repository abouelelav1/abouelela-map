import { Camera } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Nameplate } from '@/components/avatar/Nameplate';
import { StyledName } from '@/components/avatar/StyledName';
import { AccountMark } from '@/components/ui/AccountMark';
import { Text } from '@/components/ui/AppText';
import type { CosmeticRarity } from '@abouelela/shared';
import type { Loadout } from '@/domain/cosmetics/catalog';
import { isWide } from '@/domain/cosmetics/frameFit';
import { absoluteFillObject, colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { AvatarWithBorder } from './AvatarWithBorder';
import { BannerArt, CosmeticBadge, RarityTag, ThemeBackdrop, TitlePlate } from './CosmeticVisuals';

interface PlayerCardProps {
  displayName: string;
  subtitle?: string;
  loadout: Loadout;
  /** Highlights that the card shows try-on items that are not owned yet. */
  previewLabel?: string | null;
  guest?: boolean;
  /** For the check beside the name. */
  playerNumber?: number | null;
  /** Storage path of the player's photo. */
  avatarPath?: string | null;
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
export function PlayerCard({ displayName, subtitle, loadout, previewLabel, guest, playerNumber, avatarPath, onAvatarPress, avatarBusy, avatarA11yLabel, tier, power }: PlayerCardProps) {
  const badge = loadout.badge;
  const wide = isWide(loadout.avatar_border?.previewConfig.art);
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
      <View style={[styles.body, wide && styles.bodyWide]}>
        <Pressable
          style={wide ? undefined : styles.avatarWrap}
          onPress={onAvatarPress}
          disabled={!onAvatarPress || avatarBusy}
          accessibilityRole={onAvatarPress ? 'button' : undefined}
          accessibilityLabel={avatarA11yLabel}
        >
          <AvatarWithBorder name={guest ? null : displayName} path={avatarPath} size={84} border={loadout.avatar_border} roomy={wide}>
            {avatarBusy ? (
              <View style={styles.busy}>
                <ActivityIndicator color={colors.goldHighlight} />
              </View>
            ) : null}
          </AvatarWithBorder>
          {onAvatarPress ? (
            <View style={[styles.camera, wide && styles.cameraWide]} pointerEvents="none">
              <Camera size={14} color={colors.background} />
            </View>
          ) : null}
        </Pressable>
        <View style={[styles.identity, wide && styles.identityWide]}>
          <View style={[styles.nameRow, wide && styles.centred]}>
            <Nameplate item={loadout.nameplate} width={badge ? 158 : 190}>
              <StyledName name={displayName} item={loadout.name_style} style={loadout.nameplate ? styles.plated : undefined} />
            </Nameplate>
            <AccountMark playerNumber={playerNumber} size={20} />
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
  avatarWrap: { marginEnd: spacing.sm, marginStart: -12 },
  // A winged border takes the whole line, and the name goes below it.
  bodyWide: { flexDirection: 'column', alignItems: 'center', gap: spacing.xs, marginTop: -72 },
  identityWide: { flex: 0, alignSelf: 'stretch', alignItems: 'center' },
  centred: { justifyContent: 'center' },
  identity: { flex: 1, gap: spacing.xs, paddingBottom: spacing.sm },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  plated: { fontSize: fontSize.md, textAlign: 'center' },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  power: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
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
  // On the edge of the ring, off the name on the ribbon.
  cameraWide: { bottom: 52, end: 70 },
});
