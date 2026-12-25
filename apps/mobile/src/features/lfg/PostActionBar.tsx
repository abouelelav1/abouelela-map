import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { postAction, type LfgRequestStatus } from '@/domain/lfg/requests';
import type { LfgPostItem } from '@/domain/lfg/rules';
import { showDialog } from '@/lib/dialog';

import { styles } from './styles';
import type { LfgController } from './useLfg';
import type { LfgRequestsController } from './useLfgRequests';

const SENT: Record<LfgRequestStatus, { ar: string; en: string }> = {
  pending: { ar: 'طلبك وصل، ومستني الرد', en: 'Sent, waiting for a reply' },
  accepted: { ar: 'اتقبل. شوف رقم اللعبة', en: 'Accepted. See the in-game ID' },
  declined: { ar: 'الطلب متقبلش المرة دي', en: 'Not accepted this time' },
  closed: { ar: 'الإعلان اتقفل', en: 'The post is closed' },
};

/** What this player can do with a post: apply, invite, see his request, or manage his own. */
export function PostActionBar({ c, r, post, onOpen }: { c: LfgController; r: LfgRequestsController; post: LfgPostItem; onOpen: () => void }) {
  const { isAr, userId, isVerified, verificationQuery, captainedTeams } = c;
  const action = postAction(post, userId, r.items, captainedTeams.length);
  const toRequests = () => router.push('/lfg/requests' as Href);

  // An unverified player is told what is missing instead of being refused after writing.
  const open = () => {
    if (isVerified || !verificationQuery.isSuccess) return onOpen();
    showDialog(isAr ? 'وثّق حسابك الأول' : 'Verify your account first', isAr ? 'الطلبات للحسابات الموثّقة بس، والتوثيق مرة واحدة بـ 3 صور.' : 'Requests are for verified accounts only. It takes three screenshots, once.', [
      { text: isAr ? 'بعدين' : 'Later', style: 'cancel' },
      { text: isAr ? 'وثّق دلوقتي' : 'Verify now', onPress: () => router.push('/account/verify' as Href) },
    ]);
  };

  if (action.kind === 'mine') {
    return (
      <View style={styles.actionRow}>
        {action.waiting > 0 ? <GradientButton label={isAr ? `شوف الطلبات (${action.waiting})` : `See requests (${action.waiting})`} variant="gold" onPress={toRequests} style={styles.flex} /> : null}
        <GradientButton label={isAr ? 'جدّد يومين' : 'Renew 2 days'} variant={action.ended && action.waiting === 0 ? 'gold' : 'ghost'} disabled={r.busy} onPress={() => r.renew.mutate(post.id)} style={styles.flex} />
      </View>
    );
  }
  if (action.kind === 'sent') {
    const label = isAr ? SENT[action.status].ar : SENT[action.status].en;
    return action.status === 'pending' || action.status === 'accepted' ? <GradientButton label={label} variant="ghost" onPress={toRequests} /> : <Text style={styles.muted}>{label}</Text>;
  }
  if (action.kind === 'needs_team') {
    return <GradientButton label={isAr ? 'اعمل تيم عشان تدعيه' : 'Create a team to invite'} variant="ghost" onPress={() => router.push('/teams' as Href)} />;
  }
  return <GradientButton label={action.kind === 'apply' ? (isAr ? 'قدّم على التيم' : 'Apply to the team') : isAr ? 'ادعيه لتيمك' : 'Invite to my team'} variant="gold" disabled={r.busy} onPress={open} />;
}
