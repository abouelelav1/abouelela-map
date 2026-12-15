import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { CloudUpload, Swords, WifiOff } from 'lucide-react-native';
import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { getAuthService } from '@/services/auth/authService';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

/** First-launch screen: create account, log in, or continue as a guest (Game Intelligence works without login). */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const complete = useSettingsStore((s) => s.completeOnboarding);
  const available = getAuthService().available;

  const continueAsGuest = () => {
    complete();
    router.replace('/');
  };

  const points = [
    { icon: <WifiOff size={18} color={colors.goldHighlight} />, text: t('account.welcomePoints.offline') },
    { icon: <CloudUpload size={18} color={colors.primaryHover} />, text: t('account.welcomePoints.builds') },
    { icon: <Swords size={18} color={colors.success} />, text: t('account.welcomePoints.draft') },
  ];

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.lang}>
            <LanguageSwitcher />
          </View>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.brand}>
            <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
              <Text numeric style={styles.logoText}>
                AM
              </Text>
            </LinearGradient>
            <Text numeric style={styles.appName}>
              ABOUELELA MAP
            </Text>
            <Text style={styles.title} accessibilityRole="header">
              {t('account.welcomeTitle')}
            </Text>
            <Text style={styles.body}>{t('account.welcomeBody')}</Text>
          </Animated.View>

          <GradientCard contentStyle={styles.points}>
            {points.map((p, i) => (
              <Animated.View key={i} entering={FadeInDown.delay(150 + i * 80).duration(320)} style={styles.point}>
                <View style={styles.pointIcon}>{p.icon}</View>
                <Text style={styles.pointText}>{p.text}</Text>
              </Animated.View>
            ))}
          </GradientCard>

          <View style={styles.actions}>
            {available ? (
              <>
                <GradientButton label={t('account.createAccount')} onPress={() => router.push('/auth/register')} />
                <GradientButton label={t('account.login')} variant="ghost" onPress={() => router.push('/auth/login')} />
                <Pressable onPress={continueAsGuest} accessibilityRole="button" style={({ pressed }) => [styles.guest, pressed && styles.pressed]}>
                  <Text style={styles.guestText}>{t('account.continueGuest')}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.notice}>{t('account.unavailable')}</Text>
                <GradientButton label={t('account.continueGuest')} onPress={continueAsGuest} />
              </>
            )}
            <Text style={styles.note}>{t('account.guestNote')}</Text>
          </View>
          <Text style={styles.disclaimer}>{t('common.disclaimer')}</Text>
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.xl, flexGrow: 1, justifyContent: 'center' },
  lang: { alignSelf: 'flex-end', width: 200 },
  brand: { alignItems: 'center', gap: spacing.sm },
  logo: { width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', shadowColor: colors.primary, shadowOpacity: 0.6, shadowRadius: 24, elevation: 10 },
  logoText: { color: colors.text, fontSize: 30, fontWeight: fontWeight.bold },
  appName: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold, letterSpacing: 2 },
  title: { color: colors.text, fontSize: fontSize.display, fontWeight: fontWeight.black, textAlign: 'center' },
  body: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'center' },
  points: { padding: spacing.lg, gap: spacing.md },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pointIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip },
  pointText: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, textAlign: 'left' },
  actions: { gap: spacing.md },
  guest: { alignItems: 'center', paddingVertical: spacing.sm },
  guestText: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: fontWeight.bold, textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
  notice: { color: colors.goldHighlight, fontSize: fontSize.sm, textAlign: 'center', backgroundColor: 'rgba(245,158,11,0.1)', borderRadius: radius.md, padding: spacing.md },
  note: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
  disclaimer: { color: colors.textSecondary, fontSize: 10, textAlign: 'center', opacity: 0.7 },
});
