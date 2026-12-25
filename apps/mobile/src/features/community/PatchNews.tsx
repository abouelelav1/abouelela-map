import type { Hero } from '@abouelela/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { orderChanges } from '@/domain/official/patch';
import { useLatestPatch } from '@/features/hero/officialHooks';
import { PATCH_KINDS } from '@/features/patch/PatchView';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

const SHOWN = 4;
const open = (kind: string) => router.push({ pathname: '/patch', params: { kind } });

/** The latest official patch in short: a few heroes with their names, and the way to all of them. */
export function PatchNews({ heroById }: { heroById: ReadonlyMap<string, Hero> }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const patch = useLatestPatch().data;
  const mine = useSettingsStore((s) => s.interests?.heroes);
  if (!patch || !patch.changes.length) return null;
  return (
    <TacticalFrame cut={12} hazard={false} contentStyle={styles.card}>
      <Text style={styles.title}>{isAr ? `آخر باتش رسمي: ${patch.version}` : `Latest official patch: ${patch.version}`}</Text>
      {(['buff', 'nerf', 'adjust'] as const).map((key) => {
        const kind = PATCH_KINDS[key];
        const list = orderChanges(patch.changes, key, mine);
        const heroes = list.flatMap((c) => heroById.get(c.slug) ?? []).slice(0, SHOWN);
        if (!list.length) return null;
        return (
          <Pressable key={key} onPress={() => open(key)} accessibilityRole="link" accessibilityLabel={isAr ? `${kind.ar}: ${list.length}. شوفهم كلهم` : `${kind.en}: ${list.length}. See them all`} style={({ pressed }) => [styles.group, pressed && styles.pressed]}>
            <View style={styles.head}>
              <Text style={[styles.kind, { color: kind.color }]}>{`${kind[locale]} (${list.length})`}</Text>
              {list.length > heroes.length ? <Text style={styles.all}>{isAr ? 'شوفهم كلهم ›' : 'See all ›'}</Text> : null}
            </View>
            <View style={styles.row}>
              {heroes.map((h) => (
                <View key={h.id} style={styles.hero}>
                  <HeroAvatar hero={h} size={42} ringColor={kind.color} glow={false} />
                  <Text style={styles.name} numberOfLines={1}>{l(h.name)}</Text>
                </View>
              ))}
            </View>
          </Pressable>
        );
      })}
      <Text style={styles.source}>{isAr ? 'المصدر: mobilelegends.com' : 'Source: mobilelegends.com'}</Text>
    </TacticalFrame>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  group: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kind: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  all: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  row: { flexDirection: 'row' },
  hero: { width: '25%', alignItems: 'center', gap: 2 },
  name: { color: colors.text, fontSize: 12, fontWeight: fontWeight.bold, textAlign: 'center' },
  source: { color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
  pressed: { opacity: 0.8 },
});
