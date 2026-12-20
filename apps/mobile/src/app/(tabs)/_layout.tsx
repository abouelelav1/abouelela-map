import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, Tabs, router } from 'expo-router';
import { Compass, Home, Network, Swords, Trophy, UserRound, type LucideIcon } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthSession } from '@/hooks/useAuthSession';
import { useSettingsStore } from '@/stores/settingsStore';
import { competeArt } from '@/assets/uiArt';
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

/** The raised glowing Draft hexagon in the middle of the floating bar. */
const CENTER_TAB = 'play';
const BAR_HEIGHT = 68;
/** Gap between the floating bar and the screen edges. */
const BAR_INSET = 12;

const tapFeedback = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

function HexCenterButton({ focused }: { focused: boolean }) {
  return (
    <View style={[styles.centerWrap, focused && shadow.glow]}>
      <Image source={competeArt.tabDraftHex} style={[styles.hexImg, !focused && styles.hexIdle]} contentFit="contain" />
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
    <View style={[StyleSheet.absoluteFill, styles.barClip]}>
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
      screenListeners={{ tabPress: tapFeedback }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.goldHighlight,
        tabBarInactiveTintColor: colors.textSecondary,
        // Cairo needs generous line height so Arabic dots ("حسابي", "الأبطال") are never clipped.
        tabBarLabelStyle: {
          fontSize: 11,
          lineHeight: 18,
          height: 20,
          flexShrink: 0,
          fontFamily: fontFamilyFor('cairo', '700'),
        },
        tabBarItemStyle: { paddingTop: 2, paddingBottom: 0, justifyContent: 'center' },
        // Floating, rounded esports bar above the gesture area.
        tabBarStyle: {
          position: 'absolute',
          left: BAR_INSET,
          right: BAR_INSET,
          bottom: Math.max(insets.bottom, 8) + 4,
          height: BAR_HEIGHT,
          borderRadius: 22,
          backgroundColor: tactical.gunmetal,
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: tactical.steel,
          paddingTop: 6,
          paddingBottom: 6,
          ...shadow.card,
          elevation: 12,
        },
        tabBarBackground: () => <TacticalBarBackground />,
        sceneStyle: {
          backgroundColor: colors.background,
          paddingBottom: BAR_HEIGHT + Math.max(insets.bottom, 8) + 12,
        },
        tabBarIcon: ({ focused, color }) => {
          const Icon = TAB_ICONS[route.name] ?? Home;
          const tint = typeof color === 'string' ? color : colors.textSecondary;
          if (route.name === CENTER_TAB) {
            return <HexCenterButton focused={focused} />;
          }
          return (
            <View style={styles.iconWrap}>
              {focused ? <View style={styles.activeTopBar} /> : null}
              <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                <Icon size={21} color={tint} strokeWidth={focused ? 2.5 : 1.9} />
              </View>
            </View>
          );
        },
      })}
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
  barClip: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  topGlowLine: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1.5,
    opacity: 0.75,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeTopBar: {
    position: 'absolute',
    top: -9,
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.goldHighlight,
  },
  iconPill: {
    width: 36,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: colors.goldMuted,
  },
  hexImg: { width: 64, height: 64 },
  hexIdle: { opacity: 0.92 },
  centerWrap: {
    marginTop: -30,
    width: 66,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
});