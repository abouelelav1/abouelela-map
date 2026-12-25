import { create } from 'zustand';

/** The mission the player is doing right now, from its button until he finishes or closes the reminder. */
interface MissionGuideState {
  missionId: string | null;
  follow: (missionId: string) => void;
  stop: () => void;
}

export const useMissionGuideStore = create<MissionGuideState>()((set) => ({
  missionId: null,
  follow: (missionId) => set({ missionId }),
  stop: () => set({ missionId: null }),
}));
