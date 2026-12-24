import { router, type Href } from 'expo-router';
import { CheckCircle2, ShieldAlert } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { isFull, type TournamentDetail } from '@/domain/tournaments/rules';
import { colors, spacing } from '@/theme';
import { VerificationPending } from '@/features/account/VerificationPending';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** Register / withdraw box: sign-in, verification and captain checks. */
export function RegistrationGate({ c, detail }: { c: TournamentDetailController; detail: TournamentDetail }) {
  const { isAr, userId, selectedTeamId, setSelectedTeamId, busy, isVerified, verificationQuery, handleRegister, handleWithdraw } = c;
  const t = detail.tournament;

  return detail.myRegistration ? (
    <View style={styles.registeredBox}>
      <View style={styles.rowGap}>
        <CheckCircle2 size={18} color={colors.success} />
        <Text style={styles.registeredText}>
          {isAr ? 'أنت مسجل في هذه البطولة' : 'You are registered'} ({detail.myRegistration.label})
        </Text>
      </View>
      <Pressable onPress={() => void handleWithdraw()} disabled={busy} style={styles.withdrawBtn}>
        <Text style={styles.withdrawText}>{isAr ? 'انسحاب' : 'Withdraw'}</Text>
      </Pressable>
    </View>
  ) : !userId ? (
    <GradientButton
      label={isAr ? 'سجل الدخول للمشاركة' : 'Sign in to register'}
      onPress={() => router.push('/auth/login' as Href)}
    />
  ) : !verificationQuery.isSuccess ? (
    <VerificationPending isAr={isAr} failed={verificationQuery.isError} onRetry={() => void verificationQuery.refetch()} />
  ) : !isVerified ? (
    <View style={styles.verifyGate}>
      <View style={styles.rowGap}>
        <ShieldAlert size={18} color={colors.goldHighlight} />
        <Text style={styles.verifyText}>
          {isAr
            ? 'يجب توثيق حسابك الموسمي (90 يوم) قبل التسجيل في البطولة.'
            : 'Complete your 90-day seasonal verification to register.'}
        </Text>
      </View>
      <GradientButton
        label={isAr ? 'توثيق الحساب الآن' : 'Verify Account Now'}
        variant="gold"
        onPress={() => router.push('/account/verify' as Href)}
      />
    </View>
  ) : (
    <View style={styles.regActionBox}>
      {t.teamSize === 5 ? (
        detail.myCaptainedTeams.length > 0 ? (
          <View style={styles.teamsWrap}>
            <Text style={styles.smallLabel}>{isAr ? 'اختر فريقك:' : 'Select your team:'}</Text>
            <View style={styles.chipsRow}>
              {detail.myCaptainedTeams.map((team) => {
                const active = (selectedTeamId ?? detail.myCaptainedTeams[0]?.id) === team.id;
                return (
                  <Pressable
                    key={team.id}
                    onPress={() => setSelectedTeamId(team.id)}
                    style={[styles.teamChip, active && styles.teamChipActive]}
                  >
                    <Text style={styles.teamChipText}>[{team.tag}] {team.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.warnText}>
              {isAr ? 'بطولة 5v5 تتطلب أن تكون كابتن فريق مكون من 5 لاعبين موثقين.' : '5v5 requires captaining a team with 5 verified players.'}
            </Text>
            <GradientButton
              label={isAr ? 'إنشاء أو إدارة فريق 5v5' : 'Create / Manage 5v5 Team'}
              onPress={() => router.push('/teams' as Href)}
            />
          </View>
        )
      ) : null}
      <GradientButton
        label={
          isFull(t)
            ? isAr ? 'اكتمل العدد — التسجيل اتقفل' : 'Full — registration closed'
            : busy
            ? isAr ? 'جاري التسجيل...' : 'Registering...'
            : isAr ? 'تسجيل في البطولة' : 'Register for Tournament'
        }
        variant="gold"
        disabled={busy || isFull(t)}
        onPress={() => void handleRegister()}
      />
    </View>
  );
}
