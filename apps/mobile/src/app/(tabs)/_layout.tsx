import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, Tabs } from 'expo-router';
import { Compass, Home, Swords, Trophy, UserRound, type LucideIcon } from 'lucide-react-native';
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
  explore: Compass,
  profile: UserRound,
};

/** The raised glowing primary action in the middle of the bar (home reference layout). */
const CENTER_TAB = 'compete';
const BAR_HEIGHT = 74;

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
      screenListeners={{ tabPress: tapFeedback }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.goldHighlight,
        tabBarInactiveTintColor: colors.textSecondary,
        // Cairo needs generous line height so Arabic dots ("حسابي", "الأبطال") are never clipped.
        tabBarLabelStyle: { fontSize: 11, lineHeight: 18, height: 20, flexShrink: 0, fontFamily: fontFamilyFor('cairo', '700') },
        tabBarItemStyle: { paddingTop: 2, paddingBottom: 0, justifyContent: 'center' },
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: Platform.OS === 'android' ? 'rgba(18,16,30,0.94)' : 'transparent',
          borderTopColor: colors.glowBorder,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: BAR_HEIGHT + insets.bottom,
          paddingTop: 4,
          paddingBottom: Math.max(insets.bottom, 12),
          elevation: 0,
        },
        tabBarBackground: () => (
          <BlurView tint="dark" intensity={60} experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill}>
            <View style={[StyleSheet.absoluteFill, styles.barTint]} />
          </BlurView>
        ),
        sceneStyle: { backgroundColor: colors.background, paddingBottom: BAR_HEIGHT + insets.bottom },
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
      <Tabs.Screen name="compete" options={{ title: t('tabs.compete') }} />
      <Tabs.Screen name="explore" options={{ title: t('tabs.explore') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barTint: { backgroundColor: 'rgba(12,10,22,0.72)' },
  iconWrap: { alignItems: 'center' },
  activeDot: { position: 'absolute', bottom: -6, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.goldHighlight },
  centerWrap: { marginTop: -28, borderRadius: 32, borderWidth: 4, borderColor: colors.background },
  center: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
