import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Plus, Shield, ShieldAlert, UserPlus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors, gradients } from '@/theme';
import { VerificationPending } from '@/features/account/VerificationPending';
import { listStyles as styles } from './styles';
import type { MyTeamsController } from './useMyTeams';

/** Intro card with the sign-in / verification / create / join actions. */
export function TeamsHeroCard({ c }: { c: MyTeamsController }) {
  const { isAr, userId, setModal, isVerified, verificationQuery } = c;

  return (
    <GradientCard variant="highlight" contentStyle={styles.heroCard}>
      <View style={styles.heroRow}>
        <LinearGradient colors={gradients.gold} style={styles.iconBadge}>
          <Shield size={22} color={colors.background} />
        </LinearGradient>
        <View style={styles.flex}>
          <Text style={styles.heroTitle}>{isAr ? 'إدارة تشكيلتك 5v5' : 'Manage Your 5v5 Squad'}</Text>
          <Text style={styles.heroSub}>
            {isAr
              ? 'بطولات 5v5 تتطلب 5 لاعبين أساسيين بحسابات موثّقة موسمياً (90 يوم).'
              : '5v5 tournaments require 5 main players with active seasonal verification.'}
          </Text>
        </View>
      </View>

      {!userId ? (
        <GradientButton
          label={isAr ? 'سجل الدخول لإدارة فرقك' : 'Sign in to manage teams'}
          onPress={() => router.push('/auth/login' as Href)}
        />
      ) : !verificationQuery.isSuccess ? (
        <VerificationPending isAr={isAr} failed={verificationQuery.isError} onRetry={() => void verificationQuery.refetch()} />
      ) : !isVerified ? (
        <View style={styles.gateBox}>
          <View style={styles.rowGap}>
            <ShieldAlert size={16} color={colors.goldHighlight} />
            <Text style={styles.gateText}>
              {isAr ? 'وثّق حسابك الموسمي أولاً لتتمكن من إنشاء فريق أو الانضمام.' : 'Verify your account seasonally first to create or join a team.'}
            </Text>
          </View>
          <GradientButton
            label={isAr ? 'توثيق الحساب الآن' : 'Verify Account Now'}
            variant="gold"
            onPress={() => router.push('/account/verify' as Href)}
          />
        </View>
      ) : (
        <View style={styles.actionRow}>
          <Pressable onPress={() => setModal('create')} style={[styles.actionBtn, styles.primaryBtn]}>
            <Plus size={16} color={colors.background} />
            <Text style={styles.primaryBtnText}>{isAr ? 'إنشاء فريق' : 'Create Team'}</Text>
          </Pressable>
          <Pressable onPress={() => setModal('join')} style={[styles.actionBtn, styles.secondaryBtn]}>
            <UserPlus size={16} color={colors.text} />
            <Text style={styles.secondaryBtnText}>{isAr ? 'انضمام بكود' : 'Join by Code'}</Text>
          </Pressable>
        </View>
      )}
    </GradientCard>
  );
}
