import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { BookOpen, LayoutGrid, Lightbulb } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { LobbyStage } from '@/features/home/lobby/LobbyStage';
import { MetaBanner } from '@/features/home/lobby/MetaBanner';
import { ModeCarousel } from '@/features/home/lobby/ModeCarousel';
import { MyHeroes } from '@/features/home/lobby/MyHeroes';
import { ToolPills } from '@/features/home/lobby/ToolPills';
import { HomeSponsoredBanner } from '@/features/partners/HomeSponsoredBanner';
import { useIdeaPrompt } from '@/features/support/useIdeaPrompt';
import { useLocale } from '@/hooks/useLocale';
import { useIdeaWindow } from '@/stores/ideaWindowStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** A game lobby: the player's character on his stage, the modes, the quick tools and this week's meta. */
export default function HomeScreen() {
  const { t } = useTranslation();
  const isAr = useLocale().locale === 'ar';
  const { top } = useSafeAreaInsets();
  const openIdeas = useIdeaWindow((s) => s.open);
  useIdeaPrompt();
  const guideSeen = useSettingsStore((s) => s.guideSeen);
  return (
    <View style={styles.root}>
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LobbyStage />
      <ModeCarousel />
      <ToolPills />
      <MyHeroes />
      <MetaBanner />
      <View style={styles.foot}>
        <HomeSponsoredBanner />
        <Pressable onPress={() => router.push('/explore')} accessibilityRole="link" style={({ pressed }) => [styles.all, pressed && styles.pressed]}>
          <LayoutGrid size={16} color={colors.goldHighlight} />
          <Text style={styles.allText}>{isAr ? 'كل الأقسام' : 'All sections'}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/guide')} accessibilityRole="link" style={({ pressed }) => [styles.all, !guideSeen && styles.guide, pressed && styles.pressed]}>
          <BookOpen size={16} color={colors.goldHighlight} />
          <Text style={styles.allText}>{isAr ? 'إزاي تستخدم التطبيق' : 'How to use the app'}</Text>
        </Pressable>
        <Pressable onPress={() => openIdeas()} accessibilityRole="button" style={({ pressed }) => [styles.all, pressed && styles.pressed]}>
          <Lightbulb size={16} color={colors.goldHighlight} />
          <Text style={styles.allText}>{isAr ? 'عندك فكرة أو تصميم؟' : 'Have an idea or a design?'}</Text>
        </Pressable>
        <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
      </View>
    </ScrollView>
      {/* Keeps the phone's clock and icons readable while the page scrolls under them. */}
      <LinearGradient colors={[colors.background, 'rgba(9,9,15,0.7)', 'rgba(9,9,15,0)']} style={[styles.status, { height: top + spacing.sm }]} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  status: { position: 'absolute', top: 0, left: 0, right: 0 },
  root: { flex: 1, backgroundColor: colors.background },
  // The tab layout already keeps the page above the bar; this is the breathing room on top of that.
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  foot: { paddingHorizontal: spacing.md, gap: spacing.md },
  all: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  guide: { borderWidth: 1, borderColor: colors.goldHighlight, borderRadius: 8, backgroundColor: colors.goldMuted },
  allText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
