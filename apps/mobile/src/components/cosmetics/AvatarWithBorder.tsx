import type { CosmeticItem } from '@abouelela/shared';
import { Image } from 'expo-image';
import { UserRound } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { initialsOf } from '@/domain/account/avatar';
import { avatarUrlFor } from '@/services/account/avatarService';
import { colors, fontWeight } from '@/theme';

import type { BorderIntensity } from './AnimatedAvatarBorder';
import { AvatarFrame } from './AvatarFrame';

interface AvatarWithBorderProps {
  /** Null for a guest: a plain figure instead of initials. */
  name: string | null;
  /** Storage path of the photo. */
  path: string | null | undefined;
  size: number;
  border: Pick<CosmeticItem, 'previewConfig' | 'slug' | 'rarity'> | null | undefined;
  /** Without a border: a coloured ring of this kind, or the plain drawn frame when left out. */
  ring?: readonly [string, string, ...string[]];
  /** `compact` in lists: moving frames stand still. */
  intensity?: BorderIntensity;
  /** Nothing stands beside the photo, so a winged border may spread to its full width. */
  roomy?: boolean;
  /** Drawn over the photo (such as a spinner). */
  children?: ReactNode;
}

/** A player's photo inside the border he wears: the same on his profile, his public card, Home and the shop. */
export function AvatarWithBorder({ name, path, size, border, ring, intensity, roomy, children }: AvatarWithBorderProps) {
  const uri = avatarUrlFor(path);
  const [failed, setFailed] = useState<string | null>(null);
  if (!border && ring) return <PlayerAvatar name={name ?? ''} path={path} size={size} ring={ring} />;
  return (
    <AvatarFrame size={size} config={border?.previewConfig} slug={border?.slug} rarity={border?.rarity} intensity={intensity} roomy={roomy}>
      {uri && failed !== uri ? (
        <Image source={{ uri }} style={styles.fill} contentFit="cover" contentPosition="center" transition={200} onError={() => setFailed(uri)} accessible={false} />
      ) : name !== null ? (
        <Text style={[styles.initials, { fontSize: Math.round(size * 0.32), lineHeight: Math.round(size * 0.5) }]}>{initialsOf(name) || '?'}</Text>
      ) : (
        <UserRound size={Math.round(size * 0.46)} color={colors.textSecondary} />
      )}
      {children}
    </AvatarFrame>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  initials: { color: colors.text, fontWeight: fontWeight.bold, textAlign: 'center' },
});
