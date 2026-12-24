import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Search, ShieldAlert } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors, gradients } from '@/theme';
import { VerificationPending } from '@/features/account/VerificationPending';
import { styles } from './styles';
import type { LfgController } from './useLfg';

/** Intro card with the sign-in / verification / publish action. */
export function LfgHeroCard({ c }: { c: LfgController }) {
  const { isAr, userId, setModalOpen, isVerified, verificationQuery } = c;

  return (
    <GradientCard variant="highlight" contentStyle={styles.heroCard}>
      <View style={styles.heroRow}>
        <LinearGradient colors={gradients.gold} style={styles.iconWrap}>
          <Search size={20} color={colors.background} />
        </LinearGradient>
        <View style={styles.flex}>
          <Text style={styles.heroTitle}>{isAr ? 'كوّن تشكيلتك بسرعة وأمان' : 'Build Your Squad Faster'}</Text>
          <Text style={styles.heroSub}>
            {isAr
              ? 'كل إعلان هنا مرتبط بتوثيق الـ 90 يوم: عدد المباريات والسيرفر حقيقي 100%.'
              : 'Every post displays verified total matches & server ID from 90-day verification.'}
          </Text>
        </View>
      </View>

      {!userId ? (
        <GradientButton
          label={isAr ? 'سجل الدخول للاستعراض والنشر' : 'Sign in to browse & post'}
          onPress={() => router.push('/auth/login' as Href)}
        />
      ) : !verificationQuery.isSuccess ? (
        <VerificationPending isAr={isAr} failed={verificationQuery.isError} onRetry={() => void verificationQuery.refetch()} />
      ) : !isVerified ? (
        <View style={styles.gateBox}>
          <View style={styles.rowGap}>
            <ShieldAlert size={16} color={colors.goldHighlight} />
            <Text style={styles.gateText}>
              {isAr ? 'يمكنك التصفح الآن، ويلزم توثيق حسابك الموسمي لنشر إعلان.' : 'You can browse now; seasonal verification is required to publish a post.'}
            </Text>
          </View>
          <GradientButton
            label={isAr ? 'توثيق الحساب الآن' : 'Verify Account'}
            variant="gold"
            onPress={() => router.push('/account/verify' as Href)}
          />
        </View>
      ) : (
        <GradientButton
          label={isAr ? '+ نشر إعلان بحث جديد' : '+ Publish New LFG Post'}
          variant="gold"
          onPress={() => setModalOpen(true)}
        />
      )}
    </GradientCard>
  );
}
