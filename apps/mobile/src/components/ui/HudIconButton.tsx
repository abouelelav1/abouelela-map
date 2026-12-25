import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { tactical } from '@/theme';

/** Small round tactical button (search, notifications) with an optional red dot. */
export function HudIconButton({ icon, label, dot, onPress }: { icon: number; label: string; dot?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
      <Image source={icon} style={styles.icon} contentFit="contain" />
      {dot ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: tactical.steel, backgroundColor: tactical.gunmetal, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  icon: { width: 28, height: 28 },
  dot: { position: 'absolute', top: 6, right: 7, width: 10, height: 10, borderRadius: 5, backgroundColor: tactical.live, borderWidth: 1.5, borderColor: tactical.gunmetal },
});
