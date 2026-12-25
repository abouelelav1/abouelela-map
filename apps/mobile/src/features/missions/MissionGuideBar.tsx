import { useQuery } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { CheckCircle2, Target, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { missionGuide } from '@/domain/missions/guide';
import { getMissionState } from '@/domain/missions/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { fetchMissionsWithProgress } from '@/services/missions/missionsService';
import { useMissionGuideStore } from '@/stores/missionGuideStore';
import { colors, fontWeight, spacing, tactical } from '@/theme';

/** Screens with the floating bottom bar. */
const TABS = new Set(['/', '/heroes', '/compete', '/profile', '/arcade', '/coach', '/community', '/explore']);

/** Reminds the player what his mission needs while he does it, and brings him back when it is done. */
export function MissionGuideBar() {
  const missionId = useMissionGuideStore((s) => s.missionId);
  return missionId ? <Bar missionId={missionId} /> : null;
}

function Bar({ missionId }: { missionId: string }) {
  const isAr = useLocale().locale === 'ar';
  const { userId } = useAuthSession();
  const { bottom } = useSafeAreaInsets();
  const path = usePathname();
  const stop = useMissionGuideStore((s) => s.stop);
  // The same list as the missions page: recording an event refreshes both.
  const missions = useQuery({ queryKey: ['missions', 'list', userId], queryFn: () => fetchMissionsWithProgress(userId), enabled: Boolean(userId) });
  const mission = missions.data?.find((m) => m.id === missionId);
  if (!mission || path === '/missions' || path.startsWith('/auth')) return null;
  const done = getMissionState(mission) !== 'in_progress';
  const title = isAr ? mission.title.ar : mission.title.en;
  const steps = missionGuide(mission.eventKey)?.steps ?? mission.title;
  const claim = () => {
    stop();
    router.dismissTo('/missions');
  };
  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(160)} style={[styles.wrap, { bottom: bottom + spacing.md + (TABS.has(path) ? 96 : 0) }]} pointerEvents="box-none">
      <ChamferBox cut={10} corners={done ? colors.success : tactical.goldBright} stroke={done ? colors.success : tactical.goldEdge} style={styles.bar}>
        <View>{done ? <CheckCircle2 size={22} color={colors.success} /> : <Target size={22} color={colors.goldHighlight} />}</View>
        <View style={styles.flex} accessibilityLiveRegion="polite">
          <View style={styles.head}>
            <Text style={[styles.title, styles.shrink]} numberOfLines={1}>{title}</Text>
            <Text numeric style={styles.count}>{`${Math.min(mission.progress, mission.targetCount)} / ${mission.targetCount}`}</Text>
          </View>
          <Text style={styles.steps} numberOfLines={2}>{done ? (isAr ? 'خلصتها! ارجع استلم المكافأة.' : 'Done! Go back and claim the reward.') : isAr ? steps.ar : steps.en}</Text>
        </View>
        {done ? (
          <Pressable onPress={claim} accessibilityRole="button" style={({ pressed }) => [styles.claim, pressed && styles.pressed]}>
            <Text style={styles.claimText}>{isAr ? 'استلم' : 'Claim'}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={stop} hitSlop={10} accessibilityRole="button" accessibilityLabel={isAr ? 'اقفل التذكير' : 'Close the reminder'} style={styles.close}>
          <X size={18} color={colors.textSecondary} />
        </Pressable>
      </ChamferBox>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: 14, fontWeight: fontWeight.black, textAlign: 'left' },
  count: { color: colors.goldHighlight, fontSize: 15, fontWeight: fontWeight.black },
  steps: { color: colors.textSecondary, fontSize: 12, lineHeight: 19, textAlign: 'left' },
  claim: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 6, backgroundColor: colors.goldHighlight },
  claimText: { color: colors.background, fontSize: 14, fontWeight: fontWeight.black },
  close: { width: 28, height: 40, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
