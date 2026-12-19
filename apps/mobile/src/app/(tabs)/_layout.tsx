import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, Tabs, router } from 'expo-router';
import { Compass, Home, Network, Swords, Trophy, UserRound, type LucideIcon } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';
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

/** The raised glowing Draft button in the middle of the floating bar. */
const CENTER_TAB = 'play';
const BAR_HEIGHT = 66;
/** Gap between the floating bar and the screen edges. */
const BAR_INSET = 12;

const tapFeedback = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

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
        tabBarLabelStyle: { fontSize: 11, lineHeight: 18, height: 20, flexShrink: 0, fontFamily: fontFamilyFor('cairo', '700') },
        tabBarItemStyle: { paddingTop: 2, paddingBottom: 0, justifyContent: 'center' },
        // Floating, rounded bar above the gesture area (not glued to the screen edge).
        tabBarStyle: {
          position: 'absolute',
          left: BAR_INSET,
          right: BAR_INSET,
          bottom: Math.max(insets.bottom, 8) + 4,
          height: BAR_HEIGHT,
          borderRadius: 24,
          backgroundColor: Platform.OS === 'android' ? 'rgba(18,16,30,0.96)' : 'transparent',
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: colors.glowBorder,
          paddingTop: 6,
          paddingBottom: 6,
          ...shadow.card,
          elevation: 12,
        },
        tabBarBackground: () => (
          <BlurView tint="dark" intensity={60} experimentalBlurMethod="dimezisBlurView" style={[StyleSheet.absoluteFill, styles.barClip]}>
            <View style={[StyleSheet.absoluteFill, styles.barTint]} />
          </BlurView>
        ),
        sceneStyle: { backgroundColor: colors.background, paddingBottom: BAR_HEIGHT + Math.max(insets.bottom, 8) + 12 },
        tabBarIcon: ({ focused, color }) => {
          const Icon = TAB_ICONS[route.name] ?? Home;
          const tint = typeof color === 'string' ? color : colors.textSecondary;
          if (route.name === CENTER_TAB) {
            return (
              <View style={[styles.centerWrap, shadow.glow]}>
                <LinearGradient
                  colors={focused ? gradients.gold : gradients.accent}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.center}
                >
                  <Icon size={24} color={focused ? colors.background : colors.text} strokeWidth={2.4} />
                </LinearGradient>
              </View>
            );
          }
          return (
            <View style={styles.iconWrap}>
              <Icon size={22} color={tint} strokeWidth={focused ? 2.5 : 1.9} />
              {focused ? <View style={styles.activeDot} /> : null}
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
  barTint: { backgroundColor: 'rgba(12,10,22,0.72)' },
  barClip: { borderRadius: 24, overflow: 'hidden' },
  iconWrap: { alignItems: 'center' },
  activeDot: { position: 'absolute', bottom: -6, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.goldHighlight },
  centerWrap: { marginTop: -30, borderRadius: 32, borderWidth: 4, borderColor: colors.background },
  center: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
