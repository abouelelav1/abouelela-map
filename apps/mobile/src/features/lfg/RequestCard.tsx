import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import { Copy } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { HeroAvatar } from '@/components/ui/HeroAvatar';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { useHeroesByIds } from '@/db/hooks';
import type { LfgRequestItem } from '@/domain/lfg/requests';
import { LFG_RANK_LABELS } from '@/domain/lfg/rules';
import { showDialog } from '@/lib/dialog';
import { colors } from '@/theme';

import { styles } from './styles';
import type { LfgRequestsController } from './useLfgRequests';

function headline(q: LfgRequestItem, isAr: boolean): string {
  const team = q.teamName;
  if (q.status === 'accepted') return isAr ? `بقيتوا مع بعض في ${team}` : `Together in ${team}`;
  if (q.incoming) return q.joinsMe ? (isAr ? `بيدعوك لتيم ${team}` : `Invites you to ${team}`) : isAr ? `عايز ينضم لتيم ${team}` : `Wants to join ${team}`;
  return q.joinsMe ? (isAr ? `طلبك للانضمام لتيم ${team}` : `Your request to join ${team}`) : isAr ? `دعوتك له لتيم ${team}` : `Your invite to ${team}`;
}

/** One request: who it is, what he wants, and the answer. */
export function RequestCard({ r, q }: { r: LfgRequestsController; q: LfgRequestItem }) {
  const { isAr } = r;
  const heroes = useHeroesByIds(q.otherHeroes);
  const [copied, setCopied] = useState(false);
  const pending = q.status === 'pending';

  const decline = () =>
    showDialog(isAr ? 'ترفض الطلب؟' : 'Decline?', isAr ? 'هيوصله إنه متقبلش، ومش هيقدر يبعت تاني على نفس الإعلان.' : 'He is told, and cannot send again on this post.', [
      { text: isAr ? 'رجوع' : 'Back', style: 'cancel' },
      { text: isAr ? 'ارفض' : 'Decline', style: 'destructive', onPress: () => r.answer.mutate({ id: q.id, accept: false }) },
    ]);
  const accept = () =>
    showDialog(
      isAr ? 'تأكيد' : 'Confirm',
      q.joinsMe
        ? isAr ? `هتدخل تيم ${q.teamName} دلوقتي، وإعلانك هيتقفل.` : `You join ${q.teamName} now and your post closes.`
        : isAr ? `انضمام ${q.otherName} لتيم ${q.teamName} هيتم دلوقتي، والإعلان هيتقفل وباقي المتقدمين هيوصلهم خبر.` : `${q.otherName} joins ${q.teamName} now. The post closes and the others are told.`,
      [
        { text: isAr ? 'رجوع' : 'Back', style: 'cancel' },
        { text: isAr ? 'موافق' : 'Accept', onPress: () => r.answer.mutate({ id: q.id, accept: true }) },
      ],
    );
  const copy = () => {
    void Clipboard.setStringAsync(q.gameId ?? '').then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <GradientCard contentStyle={styles.postCard}>
      <Pressable
        disabled={q.otherNumber === null}
        onPress={() => router.push(`/player/${q.otherNumber}` as Href)}
        accessibilityRole={q.otherNumber === null ? undefined : 'button'}
        accessibilityLabel={isAr ? `كارت ${q.otherName}` : `${q.otherName}'s card`}
        style={styles.heroRow}
      >
        <PlayerAvatar name={q.otherName} path={q.otherAvatar} size={48} />
        <View style={styles.flex}>
          <Text style={styles.postTitle}>{q.otherName}</Text>
          <Text style={styles.heroSub}>{headline(q, isAr)}</Text>
        </View>
      </Pressable>

      <View style={styles.statsStrip}>
        {q.otherMatches !== null ? (
          <View style={styles.statBadge}>
            <Text style={styles.statLabel}>{isAr ? `مباريات موثّقة: ${q.otherMatches.toLocaleString('en-US')}` : `${q.otherMatches.toLocaleString('en-US')} verified matches`}</Text>
          </View>
        ) : null}
        {q.otherRank ? (
          <View style={styles.statBadge}>
            <Text style={styles.statLabel}>{isAr ? `رانك من بروفايله: ${LFG_RANK_LABELS[q.otherRank].ar}` : `Rank on profile: ${LFG_RANK_LABELS[q.otherRank].en}`}</Text>
          </View>
        ) : null}
      </View>
      {heroes.data?.length ? (
        <View style={styles.rolesWrap}>{heroes.data.slice(0, 5).map((h) => <HeroAvatar key={h.id} hero={h} size={36} glow={false} />)}</View>
      ) : null}
      {q.message ? <Text style={styles.noteText}>{q.message}</Text> : null}

      {q.status === 'accepted' && q.gameId ? (
        <Pressable onPress={copy} accessibilityRole="button" accessibilityLabel={isAr ? 'انسخ رقم اللعبة' : 'Copy the in-game ID'} style={styles.idBox}>
          <View style={styles.flex}>
            <Text style={styles.label}>{copied ? (isAr ? 'اتنسخ' : 'Copied') : isAr ? 'رقم اللعبة والسيرفر، دوس تنسخ الرقم' : 'In-game ID, tap to copy'}</Text>
            <Text numeric style={styles.idText}>{`${q.gameId} (${q.serverId ?? ''})`}</Text>
          </View>
          <Copy size={18} color={colors.goldHighlight} />
        </Pressable>
      ) : null}

      {pending && q.incoming ? (
        q.postLive ? (
          <View style={styles.actionRow}>
            <GradientButton label={isAr ? 'اقبل' : 'Accept'} variant="gold" disabled={r.busy} onPress={accept} style={styles.flex} />
            <GradientButton label={isAr ? 'ارفض' : 'Decline'} variant="ghost" disabled={r.busy} onPress={decline} style={styles.flex} />
          </View>
        ) : (
          <>
            <Text style={styles.minMatchesText}>{isAr ? 'الإعلان خلص. جدّده عشان تقدر تقبل.' : 'The post ended. Renew it to accept.'}</Text>
            <View style={styles.actionRow}>
              <GradientButton label={isAr ? 'جدّد الإعلان' : 'Renew the post'} variant="gold" disabled={r.busy} onPress={() => r.renew.mutate(q.postId)} style={styles.flex} />
              <GradientButton label={isAr ? 'ارفض' : 'Decline'} variant="ghost" disabled={r.busy} onPress={decline} style={styles.flex} />
            </View>
          </>
        )
      ) : null}
      {pending && !q.incoming ? (
        <GradientButton label={isAr ? 'مستني الرد. اسحب الطلب' : 'Waiting. Withdraw'} variant="ghost" disabled={r.busy} onPress={() => r.withdraw.mutate(q.id)} />
      ) : null}
      {q.status === 'accepted' ? <GradientButton label={isAr ? 'افتح صفحة التيم' : 'Open the team'} variant="ghost" onPress={() => router.push(`/teams/${q.teamId}` as Href)} /> : null}
      {q.status === 'declined' ? <Text style={styles.label}>{isAr ? 'الطلب متقبلش' : 'Not accepted'}</Text> : null}
      {q.status === 'closed' ? <Text style={styles.label}>{isAr ? 'الإعلان اتقفل قبل الرد' : 'The post closed before a reply'}</Text> : null}
    </GradientCard>
  );
}
