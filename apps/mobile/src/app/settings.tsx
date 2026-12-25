import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { BellRing, LockKeyhole, LogOut, Swords } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LegalLinks } from '@/components/LegalLinks';
import { BackHeader } from '@/components/layout/BackHeader';
import { OfflineDataCard } from '@/components/OfflineDataCard';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { useSignOut } from '@/features/account/hooks';
import { ProfileLinkCard } from '@/features/cosmetics/ProfileLinkCard';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useSettingsStore } from '@/stores/settingsStore';
import { useLocale } from '@/hooks/useLocale';
import { confirmAction } from '@/lib/confirm';
import { previewToolsAllowed } from '@/lib/previewTools';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Settings (opened from the gear on Profile): language, offline data, account, notifications, about, sign out. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const signOut = useSignOut();
  const lite = useSettingsStore((s) => s.liteEffects);
  const setLite = useSettingsStore((s) => s.setLiteEffects);
  const dev = useSettingsStore((s) => s.devMode);
  const setDev = useSettingsStore((s) => s.setDevMode);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const onSignOut = async () => {
    const ok = await confirmAction(t('account.signOutConfirm'), { confirm: t('account.signOut'), cancel: t('common.cancel') });
    if (ok) signOut.mutate(undefined, { onSuccess: () => router.back() });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={isAr ? 'الإعدادات' : 'Settings'} />

          <Text style={styles.section}>{t('profile.settings')}</Text>
          <GradientCard contentStyle={styles.card}>
            <Text style={styles.label}>{t('profile.language')}</Text>
            <LanguageSwitcher />
          </GradientCard>

          <View style={styles.links}>
            <ProfileLinkCard
              href={'/setup' as Href}
              title={isAr ? 'رانكك وأبطالك' : 'Your rank and heroes'}
              description={isAr ? 'التطبيق يبدأ من رانكك ودورك وأبطالك.' : 'The app starts from your rank, role and heroes.'}
              icon={Swords}
              stops={['#F59E0B', '#7C2D12']}
            />
          </View>
          <GradientCard contentStyle={styles.card}>
            <View style={styles.between}>
              <View style={styles.grow}>
                <Text style={styles.label}>{isAr ? 'تأثيرات خفيفة' : 'Light effects'}</Text>
                <Text style={styles.muted}>{isAr ? 'لو الموبايل بيهنّج: يقلل الشرر والدواير حوالين الشخصية ويوفر البطارية.' : 'If the phone stutters: fewer sparks and rings round the character, and less battery.'}</Text>
              </View>
              <Switch value={lite} onValueChange={setLite} accessibilityLabel={isAr ? 'تأثيرات خفيفة' : 'Light effects'} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.text} />
            </View>
          </GradientCard>

          {previewToolsAllowed ? (
            <GradientCard contentStyle={styles.card}>
              <View style={styles.between}>
                <View style={styles.grow}>
                  <Text style={styles.label}>{isAr ? 'وضع المطور' : 'Developer mode'}</Text>
                  <Text style={styles.muted}>{isAr ? 'يظهر أدوات تجربة السكنات والمراحل والترقيات في "حسابي". مش موجود في النسخة العامة.' : 'Shows the skin, stage and upgrade tools on your profile. Not in the public release.'}</Text>
                </View>
                <Switch value={dev} onValueChange={setDev} accessibilityLabel={isAr ? 'وضع المطور' : 'Developer mode'} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.text} />
              </View>
            </GradientCard>
          ) : null}

          {userId ? (
            <View style={styles.links}>
              <ProfileLinkCard
                href={'/account/privacy' as Href}
                title={isAr ? 'الحساب والخصوصية' : 'Account & privacy'}
                description={isAr ? 'مين يشوف الكارت، الإيميل والباسورد، ومسح الحساب.' : 'Card visibility, e-mail, password and account deletion.'}
                icon={LockKeyhole}
                stops={['#334155', '#0F172A']}
              />
              <ProfileLinkCard
                href={'/account/notifications' as Href}
                title={isAr ? 'إعدادات الإشعارات' : 'Notification settings'}
                description={isAr ? 'اختار إيه يرن على موبايلك وساعات الهدوء.' : 'Choose what rings your phone and quiet hours.'}
                icon={BellRing}
                stops={['#7C3AED', '#1E1B4B']}
              />
            </View>
          ) : null}

          <OfflineDataCard />

          <Text style={styles.section}>{t('profile.about')}</Text>
          <GradientCard contentStyle={styles.card}>
            <View style={styles.between}>
              <Text style={styles.label}>{t('profile.version')}</Text>
              <Text numeric style={styles.muted}>
                {version}
              </Text>
            </View>
            <Text style={styles.muted}>{t('profile.dataNotice')}</Text>
            <Text style={styles.muted}>{t('common.disclaimer')}</Text>
            <LegalLinks />
          </GradientCard>

          {userId ? (
            <Pressable onPress={() => void onSignOut()} accessibilityRole="button" style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}>
              <LogOut size={16} color={colors.danger} />
              <Text style={styles.signOutText}>{t('account.signOut')}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { padding: spacing.lg, gap: spacing.md },
  links: { gap: spacing.sm },
  section: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold, letterSpacing: 1, textAlign: 'left' },
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  grow: { flex: 1, gap: 2 },
  pressed: { opacity: 0.8 },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  signOutText: { color: colors.danger, fontSize: fontSize.md, fontWeight: fontWeight.bold },
});
