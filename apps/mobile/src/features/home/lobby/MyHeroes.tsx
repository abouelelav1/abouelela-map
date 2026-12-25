import { router } from 'expo-router';
import { UserRoundPlus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { useHeroesByIds } from '@/db';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

import { GlassBox } from './NeonFrame';

/** The player's own heroes, one tap away. Before he chooses them: a way to the first-run steps. */
export function MyHeroes() {
  const isAr = useLocale().locale === 'ar';
  const l = useLocalized();
  const interests = useSettingsStore((s) => s.interests);
  const ids = interests?.heroes ?? [];
  const heroes = useHeroesByIds(ids);
  if (interests === null)
    return (
      <Pressable onPress={() => router.push('/setup')} accessibilityRole="button" style={({ pressed }) => [styles.outer, pressed && styles.pressed]}>
        <GlassBox tone="gold" cut={10} style={styles.invite}>
          <View><UserRoundPlus size={22} color={colors.goldHighlight} /></View>
          <View style={styles.flex}>
            <Text style={styles.title}>{isAr ? 'رانكك إيه وبتلعب بمين؟' : 'Your rank and your heroes?'}</Text>
            <Text style={styles.text}>{isAr ? 'اختارهم مرة، وأبطالك يظهروا هنا.' : 'Choose once and your heroes show here.'}</Text>
          </View>
        </GlassBox>
      </Pressable>
    );
  const byId = new Map((heroes.data ?? []).map((h) => [h.id, h]));
  const mine = ids.flatMap((id) => byId.get(id) ?? []);
  if (mine.length === 0) return null;
  return (
    <View style={[styles.outer, styles.row]}>
      {mine.map((h) => (
        <Pressable key={h.id} onPress={() => router.push({ pathname: '/hero/[id]', params: { id: h.id } })} accessibilityRole="button" accessibilityLabel={l(h.name)} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
          <HeroAvatar hero={h} size={46} glow={false} />
          <Text style={styles.name} numberOfLines={1}>{l(h.name)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { marginHorizontal: spacing.md },
  flex: { flex: 1 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  hero: { width: 56, alignItems: 'center', gap: 2 },
  name: { color: colors.text, fontSize: 12, fontWeight: fontWeight.bold, textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
