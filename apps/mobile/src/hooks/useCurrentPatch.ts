import { useEffect } from 'react';

import { currentPatch } from '@/domain/official/currentPatch';
import { useLatestPatch } from '@/features/hero/officialHooks';
import { useSettingsStore } from '@/stores/settingsStore';

/** The current patch, the same on every screen; the last one seen is kept for offline use. */
export function useCurrentPatch(): string {
  const live = useLatestPatch().data?.version;
  const last = useSettingsStore((s) => s.lastPatch);
  const save = useSettingsStore((s) => s.setLastPatch);
  const version = currentPatch(live, last);
  useEffect(() => {
    if (live && version === live && last !== live) save(live);
  }, [last, live, save, version]);
  return version;
}
