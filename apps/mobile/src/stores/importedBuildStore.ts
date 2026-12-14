import type { Build } from '@abouelela/shared';
import { create } from 'zustand';

/**
 * Hands a decoded build code to the creator without putting it in the URL (codes can be
 * long and come from other people). The creator takes it once.
 */
interface ImportedBuildState {
  build: Build | null;
  set: (build: Build) => void;
  take: () => Build | null;
}

export const useImportedBuildStore = create<ImportedBuildState>((set, get) => ({
  build: null,
  set: (build) => set({ build }),
  take: () => {
    const build = get().build;
    set({ build: null });
    return build;
  },
}));
