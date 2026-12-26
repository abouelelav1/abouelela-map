import { PLATFORM_LABELS, type LiveStream } from '@abouelela/shared';
import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { BackHeader } from '@/components/layout/BackHeader';
import { EmbeddedVideo } from '@/components/video/EmbeddedVideo';
import { playableStream } from '@/domain/video/embed';
import { openLink } from '@/features/community/actions';
import { LiveChallengeCard } from '@/features/community/LiveChallengeCard';
import { useLiveStreams } from '@/features/community/hooks';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, spacing } from '@/theme';

/** A live stream inside the app. When it cannot play here, one button opens it on its own platform. */
export default function LiveScreen() {
  const { t } = useTranslation();
  const isAr = useLocale().locale === 'ar';
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, query } = useLiveStreams();
  const found = items.find((s) => s.id === id);
  // The list drops a stream when its time ends; whoever is watching keeps watching.
  const [kept, setKept] = useState<LiveStream | undefined>(found);
  if (found && found !== kept) setKept(found);
  const stream = found ?? kept;

  if (stream) return <Player key={stream.id} stream={stream} />;
  return (
    <GradientBackground>
      <SafeAreaView style={[styles.flex, styles.page]} edges={['top', 'left', 'right']}>
        <BackHeader title={isAr ? 'لايف' : 'Live'} />
        {query.isLoading ? (
          <SkeletonList count={1} variant="detail" accessibilityLabel={t('common.loading')} />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : (
          <EmptyState icon="radio-outline" title={isAr ? 'اللايف خلص' : 'This live has ended'} message={isAr ? 'شوف مين لايف دلوقتي في المجتمع.' : 'See who is live now in the community.'} />
        )}
      </SafeAreaView>
    </GradientBackground>
  );
}

function Player({ stream }: { stream: LiveStream }) {
  const isAr = useLocale().locale === 'ar';
  const { width, height } = useWindowDimensions();
  const [failed, setFailed] = useState(false);
  const video = playableStream(stream.streamUrl);
  const platform = PLATFORM_LABELS[stream.platform];
  useKeepAwake();
  // The app is upright everywhere else; a stream may be turned.
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    void ScreenOrientation.unlockAsync().catch(() => undefined);
    return () => void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
  }, []);
  if (!video) return <Redirect href="/community" />;
  const wide = width > height;
  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={wide ? [] : ['top', 'left', 'right', 'bottom']}>
        {wide ? null : <View style={styles.page}><BackHeader title={stream.creatorName} subtitle={isAr ? `لايف على ${platform}` : `Live on ${platform}`} /></View>}
        <View style={wide || !video.ratio ? styles.flex : { height: Math.max(200, width * video.ratio) }}>
          {failed ? (
            <View style={styles.failed}><Text style={styles.note}>{isAr ? `اللايف مااشتغلش هنا. افتحه على ${platform}.` : `It does not play here. Open it on ${platform}.`}</Text></View>
          ) : (
            <EmbeddedVideo video={video} title={stream.title ?? stream.creatorName} onFail={() => setFailed(true)} />
          )}
        </View>
        {wide ? null : (
          <View style={styles.page}>
            {/* Not beside a YouTube player: its rules forbid rewards tied to watching. */}
            {stream.platform === 'youtube' ? null : <LiveChallengeCard />}
            {stream.title && video.ratio ? <Text style={styles.title}>{stream.title}</Text> : null}
            <GradientButton variant={failed ? 'gold' : 'ghost'} label={isAr ? `افتحه على ${platform}` : `Open on ${platform}`} onPress={() => void openLink(stream.streamUrl, isAr)} />
          </View>
        )}
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: spacing.md, gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.md, textAlign: 'left' },
  note: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'center' },
  failed: { flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
});
