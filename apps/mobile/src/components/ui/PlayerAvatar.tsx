import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { initialsOf } from '@/domain/account/avatar';
import { avatarUrlFor } from '@/services/account/avatarService';
import { colors, fontWeight } from '@/theme';

import { Text } from './AppText';

interface PlayerAvatarProps {
  name: string;
  /** Storage path in the public `avatars` bucket. */
  path: string | null | undefined;
  size: number;
  ring?: readonly [string, string, ...string[]];
}

/** A player's photo in a coloured ring; the initials when there is no photo or it fails to load. */
export function PlayerAvatar({ name, path, size, ring = ['#7C3AED', '#4C1D95', '#2A2444'] }: PlayerAvatarProps) {
  const uri = avatarUrlFor(path);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <LinearGradient colors={ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, padding: 3 }}>
      <View style={[styles.inner, { borderRadius: (size - 6) / 2 }]}>
        {uri && failed !== uri ? (
          <Image source={{ uri }} style={styles.fill} contentFit="cover" onError={() => setFailed(uri)} accessible={false} />
        ) : (
          <Text numeric style={[styles.initials, { fontSize: size * 0.3 }]}>
            {initialsOf(name) || '?'}
          </Text>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  inner: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1930' },
  fill: { width: '100%', height: '100%' },
  initials: { color: colors.text, fontWeight: fontWeight.black },
});
