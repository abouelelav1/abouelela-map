import type { CosmeticType } from '@abouelela/shared';
import { create } from 'zustand';

import type { EvolutionMix } from '@/domain/cosmetics/evolution';

/**
 * Live "try-on" selections from the Cosmetics Shop. Not persisted: previews are free and
 * temporary; only server-verified purchases change what a player actually owns.
 * `null` = preview "nothing" for that slot; missing key = show what is equipped.
 */
interface CosmeticPreviewState {
  preview: Partial<Record<CosmeticType, string | null>>;
  /** Evolution stages shown instead of the player's own character; null = his own. */
  evolution: EvolutionMix | null;
  /** Showing a stage takes tried items off. */
  setEvolution: (mix: EvolutionMix | null) => void;
  setPreview: (type: CosmeticType, slug: string | null) => void;
  clearPreview: (type?: CosmeticType) => void;
}

export const useCosmeticPreviewStore = create<CosmeticPreviewState>()((set) => ({
  preview: {},
  evolution: null,
  setEvolution: (evolution) => set({ evolution, preview: {} }),
  setPreview: (type, slug) => set((state) => ({ preview: { ...state.preview, [type]: slug } })),
  clearPreview: (type) =>
    set((state) => {
      if (!type) return { preview: {}, evolution: null };
      const next = { ...state.preview };
      delete next[type];
      return { preview: next };
    }),
}));
