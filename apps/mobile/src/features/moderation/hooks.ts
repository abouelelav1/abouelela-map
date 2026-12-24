import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ReportReason, ReportTarget } from '@/domain/moderation/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { analytics } from '@/services/analytics';
import { fetchBlockedPlayers, reportContent, setBlock } from '@/services/moderation/moderationService';

const blocksKey = (userId: string | null) => ['moderation', 'blocks', userId] as const;

export function useReportContent() {
  return useMutation({
    mutationFn: (v: { target: ReportTarget; reason: ReportReason; details: string }) => reportContent(v.target, v.reason, v.details),
    onSuccess: (_r, v) => analytics.track({ name: 'content_reported', target: v.target.type, reason: v.reason }),
  });
}

export function useBlockedPlayers() {
  const { userId } = useAuthSession();
  return useQuery({ queryKey: blocksKey(userId), queryFn: fetchBlockedPlayers, enabled: Boolean(userId) });
}

/** Blocks or unblocks a player, then reloads everything that shows players. */
export function useSetBlock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { playerNumber: number; block: boolean }) => setBlock(v.playerNumber, v.block),
    onSuccess: (_r, v) => {
      analytics.track({ name: 'player_blocked', block: v.block });
      return qc.invalidateQueries();
    },
  });
}
