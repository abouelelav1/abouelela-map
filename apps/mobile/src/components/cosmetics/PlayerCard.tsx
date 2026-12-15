import { UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import type { Loadout } from '@/domain/cosmetics/catalog';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { AvatarFrame } from './AvatarFrame';
import { BannerArt, CosmeticBadge, ThemeBackdrop, TitlePlate } from './CosmeticVisuals';

interface PlayerCardProps {
  displayName: string;
  subtitle?: string;
  loadout: Loadout;
  /** Highlights that the card shows try-on items that are not owned yet. */
  previewLabel?: string | null;
  initials?: string;
}

/** Profile hero card rendering the full cosmetic loadout: theme, banner, frame, title, badges. */
export function PlayerCard({ displayName, subtitle, loadout, previewLabel, initials }: PlayerCardProps) {
  const badge = loadout.badge;
  return (
    <View style={[styles.card, { borderColor: loadout.profile_theme?.previewConfig.glow ? `${loadout.profile_theme.previewConfig.glow}88` : colors.glowBorder }]}>
      <ThemeBackdrop config={loadout.profile_theme?.previewConfig} slug={loadout.profile_theme?.slug} />
      <View style={styles.banner}>
        <BannerArt config={loadout.banner?.previewConfig} slug={loadout.banner?.slug} height={86} />
        {previewLabel ? (
          <View style={styles.previewTag}>
            <Text style={styles.previewText}>{previewLabel}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <View style={styles.avatarWrap}>
          <AvatarFrame size={84} config={loadout.avatar_border?.previewConfig} slug={loadout.avatar_border?.slug}>
            {initials ? (
              <Text numeric style={styles.initials}>
                {initials}
              </Text>
            ) : (
              <UserRound size={40} color={colors.textSecondary} />
            )}
          </AvatarFrame>
        </View>
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            {badge ? <CosmeticBadge item={badge} size={28} /> : null}
          </View>
          {loadout.title ? <TitlePlate item={loadout.title} /> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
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
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  initials: { color: colors.text, fontSize: 30, fontWeight: fontWeight.bold },
});
