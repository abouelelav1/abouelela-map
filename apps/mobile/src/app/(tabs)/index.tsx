import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { FeatureLinkCard } from '@/components/layout/FeatureLinkCard';
import { Screen } from '@/components/layout/Screen';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation();

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>MLBB COMPANION</Text>
        <Text style={styles.title}>{t('common.appName')}</Text>
        <Text style={styles.tagline}>{t('common.tagline')}</Text>
      </View>
      <FeatureLinkCard
        title={t('tabs.heroes')}
        description={t('home.heroesDesc')}
        icon="people"
        accent={colors.primary}
        href="/heroes"
      />
      <FeatureLinkCard
        title={t('compete.title')}
        description={t('compete.subtitle')}
        icon="trophy"
        accent={colors.gold}
        href="/compete"
      />
      <FeatureLinkCard
        title={t('explore.title')}
        description={t('explore.subtitle')}
        icon="compass"
        accent={colors.success}
        href="/explore"
      />
      <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    gap: spacing.sm,
  },
  eyebrow: { color: colors.gold, fontSize: fontSize.xs, fontWeight: fontWeight.bold, letterSpacing: 2, textAlign: 'left' },
  title: { color: colors.text, fontSize: fontSize.display, fontWeight: fontWeight.black, textAlign: 'left' },
  tagline: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'left' },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
