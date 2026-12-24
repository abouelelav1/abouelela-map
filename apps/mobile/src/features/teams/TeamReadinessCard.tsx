import { BadgeCheck, Copy, RefreshCw, ShieldAlert } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors } from '@/theme';
import { detailStyles as styles } from './styles';
import type { TeamDetailController } from './useTeamDetail';

type LoadedTeam = NonNullable<TeamDetailController['team']>;

/** 5v5 readiness and the invite code. */
export function TeamReadinessCard({ c, team }: { c: TeamDetailController; team: LoadedTeam }) {
  const { isAr, busy, isCaptain, verifiedMainCount, readyFor5v5, copyCode, handleRegenerate } = c;

  return (
    <GradientCard variant="highlight" contentStyle={styles.block}>
      {team.description ? <Text style={styles.desc}>{team.description}</Text> : null}
      <View style={[styles.readinessBanner, readyFor5v5 ? styles.readyOk : styles.readyWarn]}>
        {readyFor5v5 ? (
          <BadgeCheck size={18} color={colors.success} />
        ) : (
          <ShieldAlert size={18} color={colors.goldHighlight} />
        )}
        <Text style={styles.readinessText}>
          {readyFor5v5
            ? isAr
              ? `الفريق جاهز لبطولات 5v5 (${verifiedMainCount} لاعبين موثقين)`
              : `Ready for 5v5 tournaments (${verifiedMainCount} verified main players)`
            : isAr
              ? `محتاج ${5 - verifiedMainCount} لاعب موثق إضافي للتسجيل في بطولات 5v5`
              : `Need ${5 - verifiedMainCount} more verified main player(s) for 5v5`}
        </Text>
      </View>

      {/* Invite Code */}
      {team.inviteCode ? (
        <View style={styles.inviteBox}>
          <View style={styles.flex}>
            <Text style={styles.inviteLabel}>{isAr ? 'كود دعوة الأعضاء' : 'Squad Invite Code'}</Text>
            <Text numeric style={styles.inviteCode}>{team.inviteCode}</Text>
          </View>
          <Pressable onPress={() => void copyCode()} style={styles.iconBtn} accessibilityLabel="Copy invite code">
            <Copy size={16} color={colors.goldHighlight} />
          </Pressable>
          {isCaptain ? (
            <Pressable
              onPress={() => void handleRegenerate()}
              disabled={busy}
              style={styles.iconBtn}
              accessibilityLabel="Regenerate invite code"
            >
              <RefreshCw size={16} color={colors.text} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </GradientCard>
  );
}
