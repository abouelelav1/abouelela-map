import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { MAX_BANS, TEAM_SIZE, type DraftState } from '@/domain/draft/engine';

export type DraftSide = keyof DraftState;

interface DraftStore extends DraftState {
  add: (side: DraftSide, heroId: string) => void;
  remove: (side: DraftSide, heroId: string) => void;
  reset: () => void;
}

const LIMITS: Record<DraftSide, number> = { allies: TEAM_SIZE, enemies: TEAM_SIZE, bans: MAX_BANS };

/** The current draft survives app restarts (players set it up during the in-game draft timer). */
export const useDraftStore = create<DraftStore>()(
  persist(
    (set) => ({
      allies: [],
      enemies: [],
      bans: [],
      add: (side, heroId) =>
        set((s) => {
          if (s.allies.includes(heroId) || s.enemies.includes(heroId) || s.bans.includes(heroId)) return s;
          if (s[side].length >= LIMITS[side]) return s;
          return { ...s, [side]: [...s[side], heroId] };
        }),
      remove: (side, heroId) => set((s) => ({ ...s, [side]: s[side].filter((id) => id !== heroId) })),
      reset: () => set({ allies: [], enemies: [], bans: [] }),
    }),
    {
      name: 'abouelela.draft.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ allies: s.allies, enemies: s.enemies, bans: s.bans }),
    },
  ),
);
