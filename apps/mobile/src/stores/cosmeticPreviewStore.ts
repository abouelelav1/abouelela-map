import type { CosmeticType } from '@abouelela/shared';
import { create } from 'zustand';

/**
 * Live "try-on" selections from the style shop and the profile. Not persisted: previews are free and
 * temporary; only server-verified purchases change what a player actually owns.
 * `null` = preview "nothing" for that slot; missing key = show what is equipped.
 */
interface CosmeticPreviewState {
  preview: Partial<Record<CosmeticType, string | null>>;
  setPreview: (type: CosmeticType, slug: string | null) => void;
  clearPreview: (type?: CosmeticType) => void;
}

export const useCosmeticPreviewStore = create<CosmeticPreviewState>()((set) => ({
  preview: {},
  setPreview: (type, slug) => set((state) => ({ preview: { ...state.preview, [type]: slug } })),
  clearPreview: (type) =>
    set((state) => {
      if (!type) return { preview: {} };
      const next = { ...state.preview };
      delete next[type];
      return { preview: next };
    }),
}));
