import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { CategoryTabs } from '@/components/ui/CategoryTabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { SkeletonList } from '@/components/ui/Skeleton';
import { RequestCard } from '@/features/lfg/RequestCard';
import { styles } from '@/features/lfg/styles';
import { useLfgRequests } from '@/features/lfg/useLfgRequests';
import { colors } from '@/theme';

export default function LfgRequestsScreen() {
  const r = useLfgRequests();
  const { isAr, userId, query, items, waiting } = r;
  const [tab, setTab] = useState<'in' | 'out'>('in');
  const shown = items.filter((q) => q.incoming === (tab === 'in'));

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldHighlight} />}
        >
          <BackHeader title={isAr ? 'طلبات التيمات' : 'Team requests'} subtitle={isAr ? 'اللي قدّم ليك، واللي انت بعته' : 'What you received and what you sent'} />
          {!userId ? (
            <EmptyState icon="person-outline" title={isAr ? 'سجّل دخولك عشان تشوف طلباتك' : 'Sign in to see your requests'} actionLabel={isAr ? 'تسجيل الدخول' : 'Sign in'} onAction={() => router.push('/auth/login' as Href)} />
          ) : (
            <>
              <CategoryTabs
                tabs={[
                  { value: 'in', label: isAr ? `وصلني${waiting ? ` (${waiting})` : ''}` : `Received${waiting ? ` (${waiting})` : ''}` },
                  { value: 'out', label: isAr ? 'بعته' : 'Sent' },
                ]}
                value={tab}
                onChange={setTab}
              />
              {query.isPending ? (
                <SkeletonList />
              ) : query.isError && !query.data ? (
                <ErrorState onRetry={() => void query.refetch()} />
              ) : shown.length === 0 ? (
                <EmptyState
                  icon="people-outline"
                  title={tab === 'in' ? (isAr ? 'مفيش طلبات وصلتك' : 'No requests yet') : isAr ? 'لسه مابعتش طلبات' : 'You have not sent any'}
                  message={tab === 'in' ? (isAr ? 'انزل إعلان، واللي يقدّم عليه هيظهر هنا.' : 'Publish a post and answers appear here.') : isAr ? 'اختار إعلان وقدّم عليه، وهتتابع الرد من هنا.' : 'Pick a post, apply, and follow the reply here.'}
                  actionLabel={isAr ? 'افتح الإعلانات' : 'Open posts'}
                  onAction={() => router.push('/lfg' as Href)}
                />
              ) : (
                shown.map((q) => <RequestCard key={q.id} r={r} q={q} />)
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}
