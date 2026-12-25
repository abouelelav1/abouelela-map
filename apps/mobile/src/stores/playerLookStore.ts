import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { parseLook, type SavedLook } from '@/domain/cosmetics/look';

interface PlayerLookState {
  /** One look per account on this phone (`guest` without one). */
  looks: Record<string, SavedLook>;
  save: (owner: string, look: SavedLook) => void;
}

/**
 * The chosen evolution stage and upgrade levels. Kept on the phone only: they change how the player's own
 * screens look, never what he owns. Owned and worn items stay on the server.
 */
export const usePlayerLookStore = create<PlayerLookState>()(
  persist(
    (set) => ({
      looks: {},
      save: (owner, look) => set((s) => ({ looks: { ...s.looks, [owner]: look } })),
    }),
    {
      name: 'mobapro.player-look.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ looks: s.looks }),
      merge: (stored, current) => ({
        ...current,
        looks: Object.fromEntries(Object.entries((stored as Partial<PlayerLookState> | undefined)?.looks ?? {}).map(([k, v]) => [k, parseLook(v)])),
      }),
    },
  ),
);
