/**
 * English UI strings. This file defines the translation shape;
 * `ar.ts` is type-checked against it so no key can be missing.
 */
const en = {
  common: {
    appName: 'ABOUELELA MAP',
    tagline: 'Your MLBB companion — heroes, counters, items and drafts.',
    retry: 'Try again',
    seeAll: 'See all',
    close: 'Close',
    cancel: 'Cancel',
    search: 'Search',
    loading: 'Loading…',
    comingSoon: 'Coming soon',
    available: 'Available',
    disclaimer:
      'ABOUELELA MAP is an independent fan-made companion and is not affiliated with or endorsed by Moonton.',
    errorTitle: 'Something went wrong',
    errorBody: 'We could not load this content. Check your connection and try again.',
    emptyTitle: 'Nothing here yet',
    source: 'Source',
    patch: 'Patch',
  },
  home: {
    heroesDesc: 'Every hero with skills, tips and recommended builds.',
  },
  tabs: {
    home: 'Home',
    heroes: 'Heroes',
    compete: 'Compete',
    explore: 'Explore',
    profile: 'Profile',
  },
  compete: {
    title: 'Compete',
    subtitle: 'Win the draft before the game even starts.',
    counters: 'Counter Heroes',
    countersDesc: 'Pick any enemy hero and see who beats them — and why.',
    draft: 'Draft Assistant',
    draftDesc: 'Set allies, enemies and bans to get explained pick & ban suggestions.',
    compare: 'Hero Comparison',
    compareDesc: 'Put two heroes side by side and compare their matchup.',
  },
  explore: {
    title: 'Explore',
    subtitle: 'Guides for every part of the battlefield.',
    items: 'Items & Equipment',
    itemsDesc: 'Stats, passives, build paths and when (not) to buy.',
    emblems: 'Emblems',
    emblemsDesc: 'Which emblem fits each role and hero.',
    spells: 'Battle Spells',
    spellsDesc: 'Flicker, Retribution, Execute and when to take them.',
    lanes: 'Roles & Lanes',
    lanesDesc: 'EXP, Gold, Mid, Jungle and Roam: rotations and objectives.',
    builds: 'Builds',
    buildsDesc: 'Browse, create and share hero builds.',
  },
  profile: {
    title: 'Profile',
    guest: 'Guest player',
    guestBody: 'You are browsing as a guest. All game knowledge works without an account.',
    settings: 'Settings',
    language: 'Language',
    languageHint: 'The app restarts to apply the reading direction.',
    about: 'About',
    version: 'Version',
    dataNotice: 'Game data is editorial or community-sourced and labelled with its patch.',
  },
  data: {
    preparing: 'Preparing offline game knowledge…',
    bootError: 'The offline database could not be opened.',
    title: 'Offline data',
    dataVersion: 'Data version',
    patch: 'Patch',
    origin: 'Origin',
    originBundled: 'Bundled with the app',
    originRemote: 'Downloaded update',
    checkUpdates: 'Check for updates',
    checking: 'Checking…',
    upToDate: 'You have the latest data.',
    updated: 'Updated to data version {{version}}.',
    syncDisabled: 'Online updates are not configured in this build.',
    unsupported: 'A newer data format needs an app update.',
    syncFailed: 'Could not check for updates. You can keep using the offline data.',
  },
  language: {
    ar: 'العربية',
    en: 'English',
    switching: 'Applying language…',
  },
  roles: {
    tank: 'Tank',
    fighter: 'Fighter',
    assassin: 'Assassin',
    mage: 'Mage',
    marksman: 'Marksman',
    support: 'Support',
  },
  lanes: {
    exp: 'EXP Lane',
    gold: 'Gold Lane',
    mid: 'Mid Lane',
    jungle: 'Jungle',
    roam: 'Roam',
  },
  difficulty: {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
  },
  dataSource: {
    editorial: 'Editorial',
    community: 'Community',
  },
};

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type TranslationShape = Widen<typeof en>;

export default en satisfies TranslationShape;
