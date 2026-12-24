/**
 * Domain constants shared by the mobile app, the admin dashboard and the seed tooling.
 * Values are stable identifiers stored in the database — never translate them.
 * Display labels live in the i18n resources of each app.
 */

export const APP_NAME = 'MOBA PRO' as const;

/**
 * Current offline dataset schema version (`gameDatasetSchema` → `meta.schemaVersion`).
 * Single source of truth for the admin publisher, the mobile sync gate and the seed tools:
 * the admin must never emit a version the app refuses, and the app must not hardcode a
 * different number than the publisher.
 */
export const DATASET_SCHEMA_VERSION = 2 as const;

/** Legal notice shown wherever game data is presented. */
export const DISCLAIMER_EN =
  'MOBA PRO is an independent, unofficial fan-made companion and is not affiliated with or endorsed by Moonton. Hero, skill and item artwork belongs to Moonton and is shown for identification only.' as const;
export const DISCLAIMER_AR =
  'MOBA PRO منصة مستقلة غير رسمية من صنع المجتمع، ومش تابعة لـ Moonton ولا معتمدة منها. صور الأبطال والمهارات والمعدات ملك Moonton ومعروضة للتعريف بس.' as const;

export const LOCALES = ['ar', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'ar';
export const RTL_LOCALES: readonly Locale[] = ['ar'];

export const HERO_ROLES = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'] as const;
export type HeroRole = (typeof HERO_ROLES)[number];

export const LANES = ['exp', 'gold', 'mid', 'jungle', 'roam'] as const;
export type Lane = (typeof LANES)[number];

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const ITEM_CATEGORIES = ['attack', 'magic', 'defense', 'movement', 'jungle', 'roam'] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const SKILL_SLOTS = ['passive', 's1', 's2', 's3', 'ultimate'] as const;
export type SkillSlot = (typeof SKILL_SLOTS)[number];

/**
 * Where a piece of game knowledge came from. Always shown to users.
 * - editorial: written by the MOBA PRO team
 * - community: written by players (user builds)
 * - reference: game facts imported from a public reference pack (mlbbhub.com) — never its prose
 */
export const DATA_SOURCES = ['editorial', 'community', 'reference'] as const;

/** `full` = our complete editorial guide; `facts` = imported facts with our own overview, tips and combo; some ratings unknown. */
export const EDITORIAL_STATUSES = ['full', 'facts'] as const;
export type EditorialStatus = (typeof EDITORIAL_STATUSES)[number];

/** `draft` = Arabic machine-assisted draft awaiting review by the team. */
export const TRANSLATION_STATUSES = ['reviewed', 'draft'] as const;
export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];
export type DataSource = (typeof DATA_SOURCES)[number];

export const GAME_PHASES = ['early', 'mid', 'late'] as const;
export type GamePhase = (typeof GAME_PHASES)[number];

export const ADMIN_ROLES = ['super_admin', 'content_editor'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const DRAFT_SIDES = ['ally', 'enemy'] as const;
export type DraftSide = (typeof DRAFT_SIDES)[number];

export const DRAFT_ACTIONS = ['pick', 'ban'] as const;
export type DraftAction = (typeof DRAFT_ACTIONS)[number];
