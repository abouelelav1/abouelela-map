import { useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { HeroPickerSheet } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { useHeroesByIds } from '@/db';
import { LessonCard, useMatchLessons } from '@/features/coach/MatchLessons';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, fontSize, spacing } from '@/theme';

/** Lessons taken from professional matches, each with its moment on YouTube. */
export default function MatchLessonsScreen() {
  const { t } = useTranslation();
  const isAr = useLocale().locale === 'ar';
  const l = useLocalized();
  const params = useLocalSearchParams<{ hero?: string }>();
  const [heroId, setHeroId] = useState<string | null>(typeof params.hero === 'string' ? params.hero : null);
  const [picking, setPicking] = useState(false);
  const hero = useHeroesByIds(heroId ? [heroId] : []).data?.[0];
  const query = useMatchLessons(heroId);
  const lessons = query.data?.pages.flat() ?? [];

  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <FlatList
          data={lessons}
          keyExtractor={(x) => x.id}
          renderItem={({ item }) => <LessonCard lesson={item} />}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
          }}
          ListHeaderComponent={
            <View style={styles.top}>
              <BackHeader title={isAr ? 'دروس من ماتشات المحترفين' : 'Lessons from pro matches'} />
              <Text style={styles.note}>{isAr ? 'تحليل بالـ AI راجعه فريق MOBA PRO. كل درس معاه لقطته على يوتيوب.' : 'Read by AI and reviewed by the MOBA PRO team. Each lesson opens its moment on YouTube. Texts are in Arabic for now.'}</Text>
              <View style={styles.row}>
                <GradientButton style={styles.flex} variant="ghost" label={hero ? l(hero.name) : isAr ? 'دوّر ببطل' : 'Choose a hero'} onPress={() => setPicking(true)} />
                {heroId ? (
                  <Pressable onPress={() => setHeroId(null)} accessibilityRole="button" accessibilityLabel={isAr ? 'كل الأبطال' : 'All heroes'} style={styles.clear}>
                    <X size={20} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            query.isError ? (
              <ErrorState onRetry={() => void query.refetch()} />
            ) : query.isPending && isSupabaseConfigured() ? (
              <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />
            ) : (
              <EmptyState
                icon="school-outline"
                title={isAr ? 'لسه مفيش دروس هنا' : 'No lessons here yet'}
                message={heroId ? (isAr ? 'جرّب بطل تاني أو شوف كل الدروس.' : 'Try another hero, or see all lessons.') : isAr ? 'بنحلل ماتشات جديدة وهتنزل هنا.' : 'New matches are being read and will appear here.'}
                {...(heroId ? { actionLabel: isAr ? 'كل الدروس' : 'All lessons', onAction: () => setHeroId(null) } : {})}
              />
            )
          }
          ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator color={colors.goldHighlight} /> : undefined}
        />
      </SafeAreaView>
      <HeroPickerSheet visible={picking} title={isAr ? 'دروس مين؟' : 'Lessons with which hero?'} onClose={() => setPicking(false)} onSelect={(h) => { setHeroId(h.id); setPicking(false); }} />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  top: { gap: spacing.md },
  note: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
