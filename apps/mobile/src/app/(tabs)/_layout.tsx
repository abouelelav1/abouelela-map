import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Redirect, Tabs, router } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Polygon, Polyline, Stop } from 'react-native-svg';

import { competeArt, kineticArt } from '@/assets/uiArt';
import { Text } from '@/components/ui/AppText';
import { chamferPoints } from '@/components/ui/TacticalFrame';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, shadow, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

/** 3D tab art (owner-supplied). The Draft hexagon has its own art. */
const TAB_ART: Record<string, number> = {
  index: kineticArt.tabHome,
  heroes: kineticArt.tabHeroes,
  compete: kineticArt.tabCompete,
  profile: kineticArt.tabProfile,
};

/** Tabs shown in the bar, in order. `explore` is reachable from Home only. */
const VISIBLE_TABS = ['index', 'heroes', 'play', 'compete', 'profile'] as const;
/** The raised glowing Draft hexagon in the middle of the bar. */
const CENTER_TAB = 'play';
const BAR_HEIGHT = 68;
const BAR_INSET = 20;
const INDICATOR_W = 26;

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
const tapFeedback = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

/** Slow breathing value 0 → 1 → 0 (stays 0 with Reduce Motion). */
function usePulse(active: boolean, duration = 1600) {
  const reduceMotion = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (!active || reduceMotion) {
      v.value = withTiming(0, { duration: 150 });
      return;
    }
    v.value = withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [active, reduceMotion, duration, v]);
  return v;
}

function HexCenterButton() {
  const pulse = usePulse(true, 2000);
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.25 + pulse.value * 0.45, transform: [{ scale: 1 + pulse.value * 0.12 }] }));
  return (
    <View style={[styles.centerWrap, shadow.glow]}>
      <Animated.View style={[styles.hexGlow, glowStyle]} pointerEvents="none" />
      <Image source={competeArt.tabDraftHex} style={styles.hexImg} contentFit="contain" />
    </View>
  );
}

function TabIcon({ art, focused }: { art: number; focused: boolean }) {
  const pulse = usePulse(focused);
  const orbStyle = useAnimatedStyle(() => ({
    opacity: focused ? 0.45 + pulse.value * 0.4 : 0,
    transform: [{ scale: 0.85 + pulse.value * 0.25 }],
  }));
  return (
    <View style={styles.iconWrap}>
      {/* Ambient glow orb behind the active tab. */}
      <Animated.View style={[styles.orb, orbStyle]} pointerEvents="none" />
      <Image source={art} style={[styles.tabArt, !focused && styles.tabArtIdle]} contentFit="contain" />
    </View>
  );
}

/** Cut-corner steel bar with a gold rim, the same frame as the cards. */
function TacticalBarBackground({ width }: { width: number }) {
  if (width <= 0) return null;
  const c = 16;
  const h = BAR_HEIGHT;
  return (
    <Svg width={width} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <SvgGradient id="tabBarFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={tactical.gunmetalLight} />
          <Stop offset="1" stopColor={tactical.gunmetalDeep} />
        </SvgGradient>
      </Defs>
      <Polygon points={chamferPoints(width, h, c, 0.75)} fill="url(#tabBarFill)" stroke={tactical.steel} strokeWidth={1.5} />
      <Polyline points={`1.5,${c + 14} 1.5,${c} ${c},1.5 ${c + 14},1.5`} fill="none" stroke={tactical.goldEdge} strokeWidth={2} />
      <Polyline points={`${width - 1.5},${c + 14} ${width - 1.5},${c} ${width - c},1.5 ${width - c - 14},1.5`} fill="none" stroke={tactical.goldEdge} strokeWidth={2} />
    </Svg>
  );
}

/** Floating tactical tab bar. The gold marker lives inside the active tab, so it is right in RTL and LTR. */
/** Same press contract as expo-router's own BottomTabBar: emit tabPress, then navigateToTab unless prevented. */
function TacticalTabBar({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const routes = VISIBLE_TABS.map((name) => state.routes.find((r) => r.name === name)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const currentName = state.routes[state.index]?.name;
  // Screens opened from Home keep Home lit.
  const focusedName = ['explore', 'community', 'arcade', 'coach'].includes(currentName ?? '') ? 'index' : currentName;

  return (
    <View
      style={[styles.bar, { bottom: Math.max(insets.bottom, 8) + 10 }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <TacticalBarBackground width={width} />
      <View style={styles.row}>
        {routes.map((route) => {
          const options = descriptors[route.key]?.options;
          const focused = route.name === focusedName;
          const label = typeof options?.title === 'string' ? options.title : route.name;
          const onPress = () => {
            tapFeedback();
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const onLongPress = () => {
            emitter.emit({ type: 'tabLongPress', target: route.key });
          };
          const art = TAB_ART[route.name] ?? kineticArt.tabHome;
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
              style={styles.tab}
            >
              {focused && route.name !== CENTER_TAB ? <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(200)} style={styles.indicator} /> : null}
              {route.name === CENTER_TAB ? <HexCenterButton /> : <TabIcon art={art} focused={focused} />}
              <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // First launch: show Welcome (create account / log in / guest). Signed-in players skip it.
  const onboardingDone = useSettingsStore((s) => s.onboardingDone);
  const { session, ready } = useAuthSession();
  if (ready && !onboardingDone && !session) return <Redirect href="/welcome" />;

  return (
    <Tabs
      backBehavior="firstRoute"
      tabBar={(props) => <TacticalTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: colors.background,
          // Clear of the bar and of the Draft hexagon that rises above it.
          paddingBottom: BAR_HEIGHT + Math.max(insets.bottom, 8) + 10 + 24,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="heroes" options={{ title: t('tabs.heroes') }} />
      <Tabs.Screen
        name="play"
        options={{ title: t('tabs.draft'), tabBarAccessibilityLabel: t('tabs.draft') }}
        listeners={{
          // The Draft opens as its own full screen (Android back returns to the tab you were on).
          tabPress: (e) => {
            e.preventDefault();
            router.push('/draft');
          },
        }}
      />
      <Tabs.Screen name="compete" options={{ title: t('tabs.compete') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
      {/* All tools: opened from Home ("All tools"), not from the bar. */}
      <Tabs.Screen name="arcade" options={{ title: t('tabs.arcade'), href: null }} />
      <Tabs.Screen name="coach" options={{ title: t('tabs.coach'), href: null }} />
      <Tabs.Screen name="community" options={{ title: t('tabs.community'), href: null }} />
      <Tabs.Screen name="explore" options={{ title: t('tabs.explore'), href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: BAR_INSET,
    right: BAR_INSET,
    height: BAR_HEIGHT,
  },
  row: { flex: 1, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 4, minHeight: 48 },
  indicator: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    width: INDICATOR_W,
    height: 3,
    borderRadius: 2,
    backgroundColor: tactical.goldBright,
    shadowColor: tactical.goldBright,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  label: {
    fontSize: 11,
    lineHeight: 18,
    color: colors.textSecondary,
    fontFamily: fontFamilyFor('cairo', '700'),
  },
  labelActive: { color: colors.goldHighlight },
  iconWrap: { alignItems: 'center', justifyContent: 'center', width: 44, height: 34 },
  tabArt: { width: 32, height: 32 },
  tabArtIdle: { opacity: 0.55 },
  orb: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.goldMuted,
    shadowColor: tactical.goldBright,
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  centerWrap: { marginTop: -34, width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  hexGlow: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryMuted,
    shadowColor: colors.primaryHover,
    shadowOpacity: 1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  hexImg: { width: 64, height: 64 },
});
