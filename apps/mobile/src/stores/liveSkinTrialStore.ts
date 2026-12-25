import { create } from 'zustand';

/** A moving picture the owner is trying on every stage of the app. Not saved: it is gone after a restart. */
interface LiveSkinTrialState {
  source: string | number | null;
  setSource: (source: string | number | null) => void;
}

export const useLiveSkinTrialStore = create<LiveSkinTrialState>()((set) => ({ source: null, setSource: (source) => set({ source }) }));
