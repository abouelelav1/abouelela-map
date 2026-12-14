import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

interface ProfileLinkCardProps {
  href: Href;
  title: string;
  description: string;
  icon: LucideIcon;
  stops: [string, string];
}

/** Gradient-iconed navigation row (ref 06 menu tiles). */
export function ProfileLinkCard({ href, title, description, icon: Icon, stops }: ProfileLinkCardProps) {
  const Chevron = isRTL() ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync();
        router.push(href);
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <LinearGradient colors={stops} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon size={22} color="#FFFFFF" strokeWidth={2.2} />
      </LinearGradient>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description} numberOfLines={2}>
          {description}
        </Text>
      </View>
      <Chevron size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.glowBorder,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  pressed: { opacity: 0.86 },
  icon: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  description: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
});
