import type { HeroRole, Locale } from '@abouelela/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { NEW_IDEA_PROMPT, type IdeaPromptState } from '@/domain/support/ideas';

/** What the player told us about himself, to start each page where he needs it. */
export interface Interests {
  /** One of OFFICIAL_RANKS; 101 = all. */
  rank: number;
  roles: HeroRole[];
  heroes: string[];
}

interface SettingsState {
  /** `null` until the user picks a language — the device language is used meanwhile. */
  locale: Locale | null;
  hasHydrated: boolean;
  guestBannerDismissed: boolean;
  /** Set once the player leaves the Welcome screen (signed in or chose guest mode). */
  onboardingDone: boolean;
  /** null until the first-run steps are done or skipped. */
  interests: Interests | null;
  /** Less decoration round the character, for weak phones. */
  liteEffects: boolean;
  /** The guide page was opened once, so Home stops offering it in a big card. */
  guideSeen: boolean;
  /** When Home may offer the idea window by itself. */
  ideaPrompt: IdeaPromptState;
  setIdeaPrompt: (state: IdeaPromptState) => void;
  /** The account signed in on this phone, until it signs out: lets a known player in without a connection. */
  knownAccount: string | null;
  setKnownAccount: (userId: string | null) => void;
  /** The newest official patch seen, for the time without a connection. */
  lastPatch: string | null;
  /** The owner's preview tools on the profile (preview channel only). Off, so the profile looks as it will for players. */
  devMode: boolean;
  setLastPatch: (version: string) => void;
  setDevMode: (on: boolean) => void;
  markGuideSeen: () => void;
  setInterests: (interests: Interests) => void;
  setLiteEffects: (on: boolean) => void;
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
      interests: null,
      liteEffects: false,
      guideSeen: false,
      ideaPrompt: NEW_IDEA_PROMPT,
      setIdeaPrompt: (ideaPrompt) => set({ ideaPrompt }),
      knownAccount: null,
      setKnownAccount: (knownAccount) => set({ knownAccount }),
      lastPatch: null,
      devMode: false,
      setLastPatch: (lastPatch) => set({ lastPatch }),
      setDevMode: (devMode) => set({ devMode }),
      markGuideSeen: () => set({ guideSeen: true }),
      setInterests: (interests) => set({ interests }),
      setLiteEffects: (liteEffects) => set({ liteEffects }),
      completeOnboarding: () => set({ onboardingDone: true }),
      setLocale: (locale) => set({ locale }),
      dismissGuestBanner: () => set({ guestBannerDismissed: true }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: 'abouelela.settings.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ locale: state.locale, guestBannerDismissed: state.guestBannerDismissed, onboardingDone: state.onboardingDone, interests: state.interests, liteEffects: state.liteEffects, guideSeen: state.guideSeen, ideaPrompt: state.ideaPrompt, knownAccount: state.knownAccount, lastPatch: state.lastPatch, devMode: state.devMode }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
