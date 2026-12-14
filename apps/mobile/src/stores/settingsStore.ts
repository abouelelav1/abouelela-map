import type { Locale } from '@abouelela/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SettingsState {
  /** `null` until the user picks a language — the device language is used meanwhile. */
  locale: Locale | null;
  hasHydrated: boolean;
  guestBannerDismissed: boolean;
  setLocale: (locale: Locale) => void;
  dismissGuestBanner: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      locale: null,
      hasHydrated: false,
      guestBannerDismissed: false,
      setLocale: (locale) => set({ locale }),
      dismissGuestBanner: () => set({ guestBannerDismissed: true }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: 'abouelela.settings.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ locale: state.locale, guestBannerDismissed: state.guestBannerDismissed }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
