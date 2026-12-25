import { router, type Href } from 'expo-router';
import { Users } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors } from '@/theme';
import { CreateLfgModal } from '@/features/lfg/CreateLfgModal';
import { LfgFilters } from '@/features/lfg/LfgFilters';
import { LfgHeroCard } from '@/features/lfg/LfgHeroCard';
import { LfgPostCard } from '@/features/lfg/LfgPostCard';
import { RequestSheet } from '@/features/lfg/RequestSheet';
import { styles } from '@/features/lfg/styles';
import { useLfg } from '@/features/lfg/useLfg';
import { useLfgRequests } from '@/features/lfg/useLfgRequests';
import type { LfgPostItem } from '@/domain/lfg/rules';

export default function LfgScreen() {
  const c = useLfg();
  const r = useLfgRequests();
  const { isAr, userId, postsQuery, filteredPosts } = c;
  const [target, setTarget] = useState<LfgPostItem | null>(null);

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
            title={isAr ? 'دوّر على تيم أو لاعب' : 'Find Players & Teams (LFG)'}
            subtitle={isAr ? 'قدّم على تيم أو ادعي لاعب، والرد يوصلك هنا' : 'Apply to a team or invite a player, and get the reply here'}
          />

          <LfgHeroCard c={c} />

          {userId ? (
            <>
              <GradientButton
                label={isAr ? `طلبات التيمات${r.waiting ? ` (${r.waiting} مستني ردك)` : ''}` : `Team requests${r.waiting ? ` (${r.waiting} waiting)` : ''}`}
                variant={r.waiting ? 'gold' : 'ghost'}
                onPress={() => router.push('/lfg/requests' as Href)}
              />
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
                  <Text style={styles.emptyTitle}>{isAr ? 'مفيش إعلانات مطابقة دلوقتي' : 'No matching posts yet'}</Text>
                  <Text style={styles.muted}>
                    {isAr ? 'غيّر الفلاتر، أو انزل انت أول إعلان.' : 'Try adjusting your filters or publish the first post.'}
                  </Text>
                </GradientCard>
              ) : (
                filteredPosts.map((post, idx) => <LfgPostCard key={post.id} c={c} r={r} post={post} index={idx} onOpen={() => setTarget(post)} />)
              )}
            </>
          ) : null}
        </ScrollView>

        <CreateLfgModal c={c} />
        {target ? <RequestSheet r={r} post={target} teams={c.captainedTeams} onClose={() => setTarget(null)} /> : null}
      </SafeAreaView>
    </GradientBackground>
  );
}
