import { create } from 'zustand';

import type { IdeaKind } from '@/domain/support/rules';

interface IdeaWindowState {
  visible: boolean;
  /** Opens on the form of this kind; null asks first. */
  kind: IdeaKind | null;
  /** Home opened it, so it also offers "do not show again". */
  auto: boolean;
  open: (kind?: IdeaKind | null, auto?: boolean) => void;
  close: () => void;
}

/** The idea window can be opened from any screen; it is drawn once, at the root. */
export const useIdeaWindow = create<IdeaWindowState>()((set) => ({
  visible: false,
  kind: null,
  auto: false,
  open: (kind = null, auto = false) => set({ visible: true, kind, auto }),
  close: () => set({ visible: false }),
}));
