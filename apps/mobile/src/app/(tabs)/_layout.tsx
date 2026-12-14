import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fontSize, fontWeight, gradients, shadow } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TAB_ICONS: Record<string, { active: IconName; inactive: IconName }> = {
  index: { active: 'home', inactive: 'home-outline' },
  heroes: { active: 'people', inactive: 'people-outline' },
  compete: { active: 'trophy', inactive: 'trophy-outline' },
  explore: { active: 'compass', inactive: 'compass-outline' },
  profile: { active: 'person-circle', inactive: 'person-circle-outline' },
};

const CENTER_TAB = 'compete';

export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.goldHighlight,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
        tabBarStyle: {
          backgroundColor: 'rgba(20,18,34,0.97)',
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 66 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 10),
        },
        sceneStyle: { backgroundColor: colors.background },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = TAB_ICONS[route.name] ?? TAB_ICONS.index!;
          if (route.name === CENTER_TAB) {
            // Glowing raised primary action in the middle of the bar (home reference layout).
            return (
              <View style={[styles.centerWrap, shadow.glow]}>
                <LinearGradient
                  colors={focused ? gradients.gold : gradients.primary}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.center}
                >
                  <Ionicons name={icons.active} size={26} color={focused ? colors.background : colors.text} />
                </LinearGradient>
              </View>
            );
          }
          return <Ionicons name={focused ? icons.active : icons.inactive} size={size} color={typeof color === 'string' ? color : colors.textSecondary} />;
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
  centerWrap: { marginTop: -26, borderRadius: 30, borderWidth: 4, borderColor: colors.background },
  center: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
});
