import { useQuery } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { ACCOUNT_REQUIRED, gateOf } from '@/domain/account/gate';
import { useSignOut } from '@/features/account/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { claimDevice } from '@/services/account/deviceService';
import { getAuthService } from '@/services/auth/authService';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** Lies over the whole app while it may not be used: nobody is signed in, or this phone already has its two accounts. */
export function AccountGate() {
  const { t } = useTranslation();
  const { userId, ready } = useAuthSession();
  const path = usePathname();
  const known = useSettingsStore((s) => s.knownAccount);
  const signOut = useSignOut();
  const claim = useQuery({ queryKey: ['device', userId], queryFn: claimDevice, enabled: ACCOUNT_REQUIRED && userId !== null, staleTime: 60 * 60 * 1000 });
  const gate = gateOf({ available: getAuthService().available, ready, signedIn: userId !== null, remembered: known !== null, device: claim.data ?? null, path });

  useEffect(() => {
    if (gate !== 'welcome') return;
    if (router.canDismiss()) router.dismissAll();
    router.replace('/welcome');
  }, [gate]);

  if (gate === 'open') return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <GradientBackground>
        <View style={styles.body}>
          {gate === 'device_full' ? (
            <>
              <Text style={styles.title} accessibilityRole="header">{t('account.device.title')}</Text>
              <Text style={styles.text}>{t('account.device.body')}</Text>
              <GradientButton label={signOut.isPending ? t('common.loading') : t('account.signOut')} variant="gold" disabled={signOut.isPending} onPress={() => signOut.mutate()} style={styles.button} />
            </>
          ) : (
            <ActivityIndicator size="large" color={colors.goldHighlight} accessibilityLabel={t('common.loading')} />
          )}
        </View>
      </GradientBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'center' },
  text: { color: colors.textSecondary, fontSize: fontSize.md, lineHeight: 26, textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
