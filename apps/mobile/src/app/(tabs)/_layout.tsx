import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, Tabs, router } from 'expo-router';
import { Compass, Home, Network, Swords, Trophy, UserRound, type LucideIcon } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Polygon, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuthSession } from '@/hooks/useAuthSession';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, gradients, shadow } from '@/theme';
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

function HexCenterButton({ focused, Icon }: { focused: boolean; Icon: LucideIcon }) {
  return (
    <View style={[styles.centerWrap, shadow.glow]}>
      <Svg width={62} height={62} viewBox="0 0 64 64">
        <Defs>
          <SvgGradient id="hexFill" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={focused ? colors.goldHighlight : colors.primaryHover} />
            <Stop offset="100%" stopColor={focused ? colors.gold : colors.primary} />
          </SvgGradient>
        </Defs>
        {/* Outer obsidian cutout border */}
        <Polygon
          points="32,2 58,17 58,47 32,62 6,47 6,17"
          fill={colors.background}
          stroke={focused ? colors.goldHighlight : colors.glowBorder}
          strokeWidth="2"
        />
        {/* Inner glowing hexagon */}
        <Polygon
          points="32,7 53,19.5 53,44.5 32,57 11,44.5 11,19.5"
          fill="url(#hexFill)"
          stroke={colors.text}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
      </Svg>
      <View style={styles.hexIconOverlay} pointerEvents="none">
        <Icon size={23} color={focused ? colors.background : colors.text} strokeWidth={2.4} />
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
          backgroundColor: Platform.OS === 'android' ? colors.surface : colors.transparent,
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: colors.glowBorder,
          paddingTop: 6,
          paddingBottom: 6,
          ...shadow.card,
          elevation: 12,
        },
        tabBarBackground: () => (
          <BlurView
            tint="dark"
            intensity={65}
            experimentalBlurMethod="dimezisBlurView"
            style={[StyleSheet.absoluteFill, styles.barClip]}
          >
            <View style={[StyleSheet.absoluteFill, styles.barTint]} />
            <LinearGradient
              colors={[colors.transparent, colors.primaryHover, colors.goldHighlight, colors.primaryHover, colors.transparent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topGlowLine}
            />
          </BlurView>
        ),
        sceneStyle: {
          backgroundColor: colors.background,
          paddingBottom: BAR_HEIGHT + Math.max(insets.bottom, 8) + 12,
        },
        tabBarIcon: ({ focused, color }) => {
          const Icon = TAB_ICONS[route.name] ?? Home;
          const tint = typeof color === 'string' ? color : colors.textSecondary;
          if (route.name === CENTER_TAB) {
            return <HexCenterButton focused={focused} Icon={Icon} />;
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
  barTint: {
    backgroundColor: colors.overlay,
  },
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
  centerWrap: {
    marginTop: -28,
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hexIconOverlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});