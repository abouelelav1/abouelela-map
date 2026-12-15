import type { Locale } from '@abouelela/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SettingsState {
  /** `null` until the user picks a language — the device language is used meanwhile. */
  locale: Locale | null;
  hasHydrated: boolean;
  guestBannerDismissed: boolean;
  /** Set once the player leaves the Welcome screen (signed in or chose guest mode). */
  onboardingDone: boolean;
  completeOnboarding: () => void;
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
      onboardingDone: false,
      completeOnboarding: () => set({ onboardingDone: true }),
      setLocale: (locale) => set({ locale }),
      dismissGuestBanner: () => set({ guestBannerDismissed: true }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: 'abouelela.settings.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ locale: state.locale, guestBannerDismissed: state.guestBannerDismissed, onboardingDone: state.onboardingDone }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
