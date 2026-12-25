import { router } from 'expo-router';
import { LayoutGrid } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { LobbyStage } from '@/features/home/lobby/LobbyStage';
import { MetaBanner } from '@/features/home/lobby/MetaBanner';
import { ModeCarousel } from '@/features/home/lobby/ModeCarousel';
import { ToolPills } from '@/features/home/lobby/ToolPills';
import { HomeSponsoredBanner } from '@/features/partners/HomeSponsoredBanner';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** A game lobby: the player's character on his stage, the modes, the quick tools and this week's meta. */
export default function HomeScreen() {
  const { t } = useTranslation();
  const isAr = useLocale().locale === 'ar';
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LobbyStage />
      <ModeCarousel />
      <ToolPills />
      <MetaBanner />
      <View style={styles.foot}>
        <HomeSponsoredBanner />
        <Pressable onPress={() => router.push('/explore')} accessibilityRole="link" style={({ pressed }) => [styles.all, pressed && styles.pressed]}>
          <LayoutGrid size={16} color={colors.goldHighlight} />
          <Text style={styles.allText}>{isAr ? 'كل الأقسام' : 'All sections'}</Text>
        </Pressable>
        <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  // The tab layout already keeps the page above the bar; this is the breathing room on top of that.
  content: { gap: spacing.md, paddingBottom: spacing.xxxl },
  foot: { paddingHorizontal: spacing.md, gap: spacing.md },
  all: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  allText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
