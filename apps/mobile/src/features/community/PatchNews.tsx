import type { Hero } from '@abouelela/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { useLatestPatch } from '@/features/hero/officialHooks';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

const KINDS = [
  { key: 'buff', ar: 'اتقوّوا', en: 'Buffed', color: colors.success },
  { key: 'nerf', ar: 'اتضعّفوا', en: 'Nerfed', color: colors.danger },
  { key: 'adjust', ar: 'اتعدّلوا', en: 'Adjusted', color: colors.goldHighlight },
] as const;
const SHOWN = 5;

/** The latest official patch: who went up and who went down. Tapping a hero opens what changed. */
export function PatchNews({ heroById }: { heroById: ReadonlyMap<string, Hero> }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const patch = useLatestPatch().data;
  if (!patch || !patch.changes.length) return null;
  return (
    <TacticalFrame cut={12} hazard={false} contentStyle={styles.card}>
      <Text style={styles.title}>{isAr ? `آخر باتش رسمي: ${patch.version}` : `Latest official patch: ${patch.version}`}</Text>
      {KINDS.map((k) => {
        const changed = patch.changes.filter((c) => c.direction === k.key);
        const heroes = changed.flatMap((c) => heroById.get(c.slug) ?? []);
        if (!heroes.length) return null;
        return (
          <View key={k.key} style={styles.row}>
            <Text style={[styles.kind, { color: k.color }]}>{`${k[locale]} (${changed.length})`}</Text>
            {heroes.slice(0, SHOWN).map((h) => (
              <Pressable key={h.id} onPress={() => router.push({ pathname: '/hero/[id]', params: { id: h.id } })} hitSlop={4} accessibilityRole="link" accessibilityLabel={`${l(h.name)}, ${k[locale]}`}>
                <HeroAvatar hero={h} size={38} ringColor={k.color} glow={false} />
              </Pressable>
            ))}
            {heroes.length > SHOWN ? <Text style={styles.more}>{`+${heroes.length - SHOWN}`}</Text> : null}
          </View>
        );
      })}
      <Text style={styles.source}>{isAr ? 'المصدر: mobilelegends.com. دوس على البطل تشوف اتغير فيه إيه.' : 'Source: mobilelegends.com. Tap a hero to see what changed.'}</Text>
    </TacticalFrame>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  kind: { width: 92, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  more: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  source: { color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
});
