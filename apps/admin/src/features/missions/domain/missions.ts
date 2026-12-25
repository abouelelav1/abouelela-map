export const MISSION_CADENCES = ['daily', 'weekly', 'season'] as const;
export type MissionCadence = (typeof MISSION_CADENCES)[number];

export const MISSION_EVENT_KEYS = [
  'daily_login',
  'open_hero',
  'view_counter',
  'save_build',
  'share_build',
  'complete_draft',
  'tournament_match_played',
  'verify_profile',
] as const;
export type MissionEventKey = (typeof MISSION_EVENT_KEYS)[number];

export interface MissionInput {
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  cadence: string;
  eventKey: string;
  targetCount: number;
  xpReward: number;
  /** Earn-only Coins (0 = XP only). */
  coinsReward?: number;
}

export interface ValidMissionInput {
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  cadence: MissionCadence;
  eventKey: MissionEventKey;
  targetCount: number;
  xpReward: number;
  coinsReward: number;
}

export const STARTER_MISSIONS: readonly ValidMissionInput[] = [
  {
    slug: 'daily-check-in',
    titleAr: 'تسجيل الدخول اليومي',
    titleEn: 'Daily Check-In',
    descriptionAr: 'افتح ساحة المهام في MOBA PRO يومياً لتحصل على XP مجاني.',
    descriptionEn: 'Open the MOBA PRO Missions hub daily for instant XP.',
    cadence: 'daily',
    eventKey: 'daily_login',
    targetCount: 1,
    xpReward: 25,
    coinsReward: 5,
  },
  {
    slug: 'daily-counter-scout',
    titleAr: 'دراسة كاونتر بطل',
    titleEn: 'Counter Scout',
    descriptionAr: 'استعرض دليل الكاونتر لبطلين لتطوير قرارات الدرافت.',
    descriptionEn: 'Inspect counter guides for 2 heroes to sharpen your draft.',
    cadence: 'daily',
    eventKey: 'view_counter',
    targetCount: 2,
    xpReward: 40,
    coinsReward: 8,
  },
  {
    slug: 'weekly-draft-strategist',
    titleAr: 'محلل الدرافت الأسبوعي',
    titleEn: 'Weekly Draft Strategist',
    descriptionAr: 'أكمل تحليل 3 مباريات في مساعد الدرافت 5v5 هذا الأسبوع.',
    descriptionEn: 'Complete 3 team analyses in the 5v5 Draft Assistant this week.',
    cadence: 'weekly',
    eventKey: 'complete_draft',
    targetCount: 3,
    xpReward: 120,
    coinsReward: 24,
  },
  {
    slug: 'weekly-build-architect',
    titleAr: 'مهندس البلدات',
    titleEn: 'Build Architect',
    descriptionAr: 'احفظ أو شارك بيلد مخصص لأبطالك المفضلين.',
    descriptionEn: 'Save 2 custom hero builds for your main roles.',
    cadence: 'weekly',
    eventKey: 'save_build',
    targetCount: 2,
    xpReward: 100,
    coinsReward: 20,
  },
  {
    slug: 'season-verified-pro',
    titleAr: 'توثيق حساب الموسم',
    titleEn: 'Season Verified Pro',
    descriptionAr: 'وثّق حسابك في اللعبة مرة واحدة بتلات صور، وشارك في البطولات.',
    descriptionEn: 'Verify your game account once, with three screenshots.',
    cadence: 'season',
    eventKey: 'verify_profile',
    targetCount: 1,
    xpReward: 300,
    coinsReward: 60,
  },
  {
    slug: 'season-tournament-warrior',
    titleAr: 'محارب البطولات',
    titleEn: 'Tournament Warrior',
    descriptionAr: 'العب 3 مباريات رسمية في بطولات MOBA PRO هذا الموسم.',
    descriptionEn: 'Play 3 official MOBA PRO tournament matches this season.',
    cadence: 'season',
    eventKey: 'tournament_match_played',
    targetCount: 3,
    xpReward: 500,
    coinsReward: 100,
  },
];

export function validateMissionInput(
  input: MissionInput,
): { ok: true; data: ValidMissionInput } | { ok: false; error: string } {
  const slug = input.slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 64) {
    return { ok: false, error: 'bad_slug' };
  }
  const titleAr = input.titleAr.trim();
  const titleEn = input.titleEn.trim();
  if (titleAr.length < 3 || titleEn.length < 3) {
    return { ok: false, error: 'bad_title' };
  }
  if (!(MISSION_CADENCES as readonly string[]).includes(input.cadence)) {
    return { ok: false, error: 'bad_cadence' };
  }
  if (!(MISSION_EVENT_KEYS as readonly string[]).includes(input.eventKey)) {
    return { ok: false, error: 'bad_event_key' };
  }
  if (!Number.isInteger(input.targetCount) || input.targetCount < 1 || input.targetCount > 100) {
    return { ok: false, error: 'bad_target' };
  }
  if (!Number.isInteger(input.xpReward) || input.xpReward < 1 || input.xpReward > 1000) {
    return { ok: false, error: 'bad_xp' };
  }
  const coinsReward = input.coinsReward ?? 0;
  if (!Number.isInteger(coinsReward) || coinsReward < 0 || coinsReward > 10000) {
    return { ok: false, error: 'bad_coins' };
  }
  return {
    ok: true,
    data: {
      slug,
      titleAr,
      titleEn,
      descriptionAr: input.descriptionAr?.trim() || null,
      descriptionEn: input.descriptionEn?.trim() || null,
      cadence: input.cadence as MissionCadence,
      eventKey: input.eventKey as MissionEventKey,
      targetCount: input.targetCount,
      xpReward: input.xpReward,
      coinsReward,
    },
  };
}
