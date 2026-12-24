import { Users } from 'lucide-react-native';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors } from '@/theme';
import { CreateLfgModal } from '@/features/lfg/CreateLfgModal';
import { LfgFilters } from '@/features/lfg/LfgFilters';
import { LfgHeroCard } from '@/features/lfg/LfgHeroCard';
import { LfgPostCard } from '@/features/lfg/LfgPostCard';
import { styles } from '@/features/lfg/styles';
import { useLfg } from '@/features/lfg/useLfg';

export default function LfgScreen() {
  const c = useLfg();
  const { isAr, userId, postsQuery, filteredPosts } = c;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={postsQuery.isRefetching}
              onRefresh={() => void postsQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'البحث عن لاعبين وفرق (LFG)' : 'Find Players & Teams (LFG)'}
            subtitle={isAr ? 'بيانات السيرفر والمباريات موثّقة تلقائياً من حساب اللاعب' : 'Verified server & total matches pulled directly from seasonal check'}
          />

          <LfgHeroCard c={c} />

          {userId ? (
            <>
              <LfgFilters c={c} />

              {postsQuery.isPending ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color={colors.goldHighlight} />
                </View>
              ) : postsQuery.isError && !postsQuery.data ? (
                <ErrorState onRetry={() => void postsQuery.refetch()} />
              ) : filteredPosts.length === 0 ? (
                <GradientCard contentStyle={styles.centerBox}>
                  <Users size={30} color={colors.textSecondary} />
                  <Text style={styles.emptyTitle}>{isAr ? 'لا توجد إعلانات مطابقة حالياً' : 'No matching posts yet'}</Text>
                  <Text style={styles.muted}>
                    {isAr ? 'جرّب تغيير الفلاتر أو انشر إعلانك الأول الآن.' : 'Try adjusting your filters or publish the first post.'}
                  </Text>
                </GradientCard>
              ) : (
                filteredPosts.map((post, idx) => <LfgPostCard key={post.id} c={c} post={post} index={idx} />)
              )}
            </>
          ) : null}
        </ScrollView>

        <CreateLfgModal c={c} />
      </SafeAreaView>
    </GradientBackground>
  );
}
