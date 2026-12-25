import type { Hero, HeroRole } from '@abouelela/shared';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { ErrorState, FilterChips, GradientBackground, GradientButton, HeroAvatar, SearchBar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { useHeroes } from '@/db';
import { MAX_HEROES, toggleHero } from '@/domain/home/interests';
import { OFFICIAL_RANKS } from '@/domain/official/stats';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { useSettingsStore, type Interests } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

const ROLES: readonly HeroRole[] = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];

/** First-run steps, and later "your rank and heroes" in the settings: rank, roles and favourite heroes on one page. */
export default function SetupScreen() {
  const { t } = useTranslation();
  const isAr = useLocale().locale === 'ar';
  const { bottom } = useSafeAreaInsets();
  const saved = useSettingsStore((s) => s.interests);
  const save = useSettingsStore((s) => s.setInterests);
  const [choice, setChoice] = useState<Interests>(saved ?? { rank: 101, roles: [], heroes: [] });
  const [query, setQuery] = useState('');
  const heroes = useHeroes({ query });
  // The player's own roles first; the rest stay reachable below and by search.
  const list = useMemo(() => [...(heroes.data ?? [])].sort((a, b) => Number(b.roles.some((r) => choice.roles.includes(r))) - Number(a.roles.some((r) => choice.roles.includes(r)))), [choice.roles, heroes.data]);
  const guideSeen = useSettingsStore((s) => s.guideSeen);
  // The first time, the guide comes next; later this is only a settings page.
  const leave = () => (saved === null && !guideSeen ? router.replace('/guide') : router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <FlatList
          data={list}
          numColumns={4}
          keyExtractor={(h) => h.id}
          extraData={choice.heroes}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: bottom + 110 }]}
          columnWrapperStyle={styles.columns}
          ListHeaderComponent={
            <View style={styles.head}>
              <BackHeader title={isAr ? 'خلينا نعرفك' : 'About you'} subtitle={isAr ? 'اختياراتك بتفضل على موبايلك، وتقدر تغيرها من الإعدادات.' : 'Your choices stay on this phone. Change them any time in Settings.'} />
              <Text style={styles.title}>{isAr ? 'رانكك إيه؟' : 'Your rank?'}</Text>
              <FilterChips multiple={false} selected={[String(choice.rank)]} onChange={(next) => next[0] && setChoice({ ...choice, rank: Number(next[0]) })} options={OFFICIAL_RANKS.map((r) => ({ value: String(r.id), label: r.id === 101 ? (isAr ? 'أقل من Epic' : 'Below Epic') : isAr ? r.ar : r.en }))} />
              <Text style={styles.title}>{isAr ? 'بتلعب إيه؟' : 'What do you play?'}</Text>
              <FilterChips selected={choice.roles} onChange={(roles) => setChoice({ ...choice, roles })} options={ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))} />
              <Text style={styles.title}>{isAr ? `أبطالك (${choice.heroes.length} من ${MAX_HEROES})` : `Your heroes (${choice.heroes.length} of ${MAX_HEROES})`}</Text>
              <SearchBar value={query} onChangeText={setQuery} placeholder={isAr ? 'دوّر على بطل' : 'Find a hero'} />
            </View>
          }
          ListEmptyComponent={heroes.isPending ? <SkeletonList count={3} accessibilityLabel={t('common.loading')} /> : heroes.isError ? <ErrorState onRetry={() => void heroes.refetch()} /> : <Text style={styles.none}>{isAr ? 'مفيش بطل بالاسم ده.' : 'No hero by that name.'}</Text>}
          renderItem={({ item }) => <Choice hero={item} on={choice.heroes.includes(item.id)} onPress={() => setChoice({ ...choice, heroes: toggleHero(choice.heroes, item.id) })} />}
        />
        <View style={[styles.bar, { paddingBottom: bottom + spacing.md }]}>
          {saved === null ? (
            <Pressable
              onPress={() => {
                save({ rank: 101, roles: [], heroes: [] });
                leave();
              }}
              accessibilityRole="button"
              style={styles.skip}
            >
              <Text style={styles.skipText}>{isAr ? 'بعدين' : 'Skip'}</Text>
            </Pressable>
          ) : null}
          <View style={styles.flex}>
            <GradientButton
              label={isAr ? 'احفظ' : 'Save'}
              variant="gold"
              onPress={() => {
                save(choice);
                leave();
              }}
            />
          </View>
        </View>
      </SafeAreaView>
    </GradientBackground>
  );
}

function Choice({ hero, on, onPress }: { hero: Hero; on: boolean; onPress: () => void }) {
  const l = useLocalized();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={l(hero.name)} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
      <HeroAvatar hero={hero} size={58} glow={false} ringColor={on ? colors.goldHighlight : undefined} />
      {on ? <View style={styles.check}><Check size={13} color={colors.background} strokeWidth={3} /></View> : null}
      <Text style={[styles.name, on && styles.nameOn]} numberOfLines={1}>{l(hero.name)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  head: { gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  columns: { gap: spacing.sm },
  hero: { width: '23%', alignItems: 'center', gap: 4 },
  check: { position: 'absolute', top: 0, right: 8, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldHighlight },
  name: { color: colors.textSecondary, fontSize: 12, fontWeight: fontWeight.bold, textAlign: 'center' },
  nameOn: { color: colors.goldHighlight },
  none: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center', padding: spacing.lg },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: 'rgba(12,13,17,0.98)', borderTopWidth: 1, borderTopColor: tactical.goldEdge },
  skip: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
});
