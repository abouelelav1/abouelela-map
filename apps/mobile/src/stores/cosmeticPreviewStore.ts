import type { CosmeticType } from '@abouelela/shared';
import { create } from 'zustand';

/**
 * Live "try-on" selections from the Cosmetics Shop. Not persisted: previews are free and
 * temporary; only server-verified purchases change what a player actually owns.
 * `null` = preview "nothing" for that slot; missing key = show what is equipped.
 */
interface CosmeticPreviewState {
  preview: Partial<Record<CosmeticType, string | null>>;
  /** Evolution stage (1–10) shown instead of the player's own character; null = his own. */
  evolutionStage: number | null;
  /** Showing a stage takes tried items off. */
  setEvolutionStage: (stage: number | null) => void;
  setPreview: (type: CosmeticType, slug: string | null) => void;
  clearPreview: (type?: CosmeticType) => void;
}

export const useCosmeticPreviewStore = create<CosmeticPreviewState>()((set) => ({
  preview: {},
  evolutionStage: null,
  setEvolutionStage: (evolutionStage) => set({ evolutionStage, preview: {} }),
  setPreview: (type, slug) => set((state) => ({ preview: { ...state.preview, [type]: slug } })),
  clearPreview: (type) =>
    set((state) => {
      if (!type) return { preview: {}, evolutionStage: null };
      const next = { ...state.preview };
      delete next[type];
      return { preview: next };
    }),
}));
