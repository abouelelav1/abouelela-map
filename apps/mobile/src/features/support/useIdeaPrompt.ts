import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { countDay, mayPrompt } from '@/domain/support/ideas';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useDialogStore } from '@/lib/dialog';
import { useIdeaWindow } from '@/stores/ideaWindowStore';
import { useSettingsStore } from '@/stores/settingsStore';

/** Long enough to look around first. */
const WAIT_MS = 6000;

/** Home opens the idea window by itself now and then, for a signed-in player who has been here before. */
export function useIdeaPrompt() {
  const { userId } = useAuthSession();
  useFocusEffect(
    useCallback(() => {
      if (!userId) return undefined;
      const { ideaPrompt, setIdeaPrompt } = useSettingsStore.getState();
      const next = countDay(ideaPrompt, new Date().toISOString().slice(0, 10));
      if (next !== ideaPrompt) setIdeaPrompt(next);
      if (!mayPrompt(next, Date.now())) return undefined;
      const timer = setTimeout(() => {
        // Never on top of another message.
        if (useDialogStore.getState().queue.length === 0) useIdeaWindow.getState().open(null, true);
      }, WAIT_MS);
      return () => clearTimeout(timer);
    }, [userId]),
  );
}
