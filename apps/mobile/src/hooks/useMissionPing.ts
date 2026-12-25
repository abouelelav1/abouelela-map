import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import type { ClientMissionEvent } from '@/domain/missions/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { recordMissionEvent } from '@/services/missions/missionsService';

/** Reports mission progress for signed-in players. Failures are silent: missions never block a screen. */
export function useRecordMission() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  return useCallback(
    (event: ClientMissionEvent) => {
      if (!userId) return;
      void recordMissionEvent(event)
        .then((bumped) => {
          if (bumped > 0) void qc.invalidateQueries({ queryKey: ['missions', 'list'] });
        })
        .catch(() => undefined);
    },
    [userId, qc],
  );
}

/** Reports once for every new `key` (for example each hero whose counters are opened). */
export function useMissionPing(event: ClientMissionEvent, key: string | null | undefined): void {
  const record = useRecordMission();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!key || last.current === key) return;
    last.current = key;
    record(event);
  }, [event, key, record]);
}
