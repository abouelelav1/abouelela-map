import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, Tabs, router } from 'expo-router';
import { Compass, Home, Network, Swords, Trophy, UserRound, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ComponentProps } from 'react';
import { I18nManager, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { competeArt } from '@/assets/uiArt';
import { Text } from '@/components/ui/AppText';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, gradients, shadow, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

const TAB_ICONS: Record<string, LucideIcon> = {
  index: Home,
  heroes: Swords,
  compete: Trophy,
  play: Network,
  explore: Compass,
  profile: UserRound,
};

/** Tabs shown in the bar, in order. `explore` is reachable from Home only. */
const VISIBLE_TABS = ['index', 'heroes', 'play', 'compete', 'profile'] as const;
/** The raised glowing Draft hexagon in the middle of the bar. */
const CENTER_TAB = 'play';
const BAR_HEIGHT = 68;
const BAR_INSET = 12;
const INDICATOR_W = 26;

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
/** React Navigation passes its tab navigator helpers to every custom tab bar at runtime. */
interface TabNavigationHelpers {
  emit: (event: { type: 'tabPress' | 'tabLongPress'; target?: string; canPreventDefault?: boolean }) => { defaultPrevented: boolean };
  navigate: (name: string, params?: object) => void;
}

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

function TabIcon({ Icon, focused }: { Icon: LucideIcon; focused: boolean }) {
  const pulse = usePulse(focused);
  const glowStyle = useAnimatedStyle(() => ({ opacity: focused ? 0.35 + pulse.value * 0.4 : 0, transform: [{ scale: 0.9 + pulse.value * 0.2 }] }));
  return (
    <View style={styles.iconWrap}>
      <Animated.View style={[styles.iconGlow, glowStyle]} pointerEvents="none" />
      <View style={[styles.iconPill, focused && styles.iconPillActive]}>
        <Icon size={21} color={focused ? colors.goldHighlight : colors.textSecondary} strokeWidth={focused ? 2.5 : 1.9} />
      </View>
    </View>
  );
}

/** Dark metallic bar with faint diagonal stripes and a gold top highlight. */
function TacticalBarBackground() {
  const stripes = [];
  for (let x = -40; x < 520; x += 18) {
    stripes.push(<Line key={x} x1={x} y1={BAR_HEIGHT} x2={x + 30} y2={0} stroke={tactical.steel} strokeOpacity={0.28} strokeWidth={1} />);
  }
  return (
    <View style={[StyleSheet.absoluteFill, styles.barClip]} pointerEvents="none">
      <LinearGradient colors={gradients.gunmetal} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} viewBox={`0 0 480 ${BAR_HEIGHT}`} preserveAspectRatio="none">
        {stripes}
      </Svg>
      <LinearGradient
        colors={[colors.transparent, tactical.goldEdge, tactical.goldBright, tactical.goldEdge, colors.transparent]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.topGlowLine}
      />
    </View>
  );
}

/** Floating tactical tab bar with a gold indicator that slides to the active tab. */
function TacticalTabBar(props: TabBarProps) {
  const { state, descriptors } = props;
  const navigation = (props as unknown as { navigation: TabNavigationHelpers }).navigation;
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const routes = VISIBLE_TABS.map((name) => state.routes.find((r) => r.name === name)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const focusedName = state.routes[state.index]?.name;
  const activeIndex = routes.findIndex((r) => r.name === focusedName);
  const tabW = width / Math.max(1, routes.length);

  const x = useSharedValue(0);
  useEffect(() => {
    if (activeIndex < 0 || tabW <= 0) return;
    // Row order mirrors in RTL; `left` itself is swapped to `right` when RN swaps sides in RTL.
    const slot = I18nManager.isRTL ? routes.length - 1 - activeIndex : activeIndex;
    const desiredLeft = slot * tabW + tabW / 2 - INDICATOR_W / 2;
    const anchorLeft = I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL ? width - INDICATOR_W : 0;
    const target = desiredLeft - anchorLeft;
    x.value = reduceMotion ? target : withTiming(target, { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [activeIndex, tabW, width, routes.length, reduceMotion, x]);
  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      style={[styles.bar, { bottom: Math.max(insets.bottom, 8) + 4 }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <TacticalBarBackground />
      {width > 0 && activeIndex >= 0 && routes[activeIndex]?.name !== CENTER_TAB ? (
        <Animated.View style={[styles.indicator, indicatorStyle]} pointerEvents="none" />
      ) : null}
      <View style={styles.row}>
        {routes.map((route) => {
          const options = descriptors[route.key]?.options;
          const focused = route.name === focusedName;
          const label = typeof options?.title === 'string' ? options.title : route.name;
          const onPress = () => {
            tapFeedback();
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params as object | undefined);
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
          const Icon = TAB_ICONS[route.name] ?? Home;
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
              {route.name === CENTER_TAB ? <HexCenterButton /> : <TabIcon Icon={Icon} focused={focused} />}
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
          paddingBottom: BAR_HEIGHT + Math.max(insets.bottom, 8) + 12,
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
    borderRadius: 22,
    borderWidth: 1,
    borderColor: tactical.steel,
    backgroundColor: tactical.gunmetal,
    ...shadow.card,
    elevation: 12,
  },
  barClip: { borderRadius: 22, overflow: 'hidden' },
  topGlowLine: { position: 'absolute', top: 0, left: 24, right: 24, height: 1.5, opacity: 0.75 },
  row: { flex: 1, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 4, minHeight: 48 },
  indicator: {
    position: 'absolute',
    top: 3,
    left: 0,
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
  iconWrap: { alignItems: 'center', justifyContent: 'center' },
  iconGlow: {
    position: 'absolute',
    width: 40,
    height: 34,
    borderRadius: 14,
    backgroundColor: colors.goldMuted,
    shadowColor: colors.goldHighlight,
    shadowOpacity: 0.8,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  iconPill: { width: 36, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  iconPillActive: { backgroundColor: colors.goldMuted },
  centerWrap: { marginTop: -34, width: 66, height: 66, alignItems: 'center', justifyContent: 'center' },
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
