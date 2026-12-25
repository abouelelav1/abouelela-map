import type { MissionEventKey } from './rules';

export interface MissionGuide {
  /** The screen where the mission is done; null when it counts by itself. */
  href: string | null;
  action: { ar: string; en: string };
  /** What to do there, in one line. */
  steps: { ar: string; en: string };
}

/** Where each mission is done and how, so its button leads straight there. */
export const MISSION_GUIDES: Record<MissionEventKey, MissionGuide> = {
  daily_login: { href: null, action: { ar: 'بتتحسب لوحدها', en: 'Counts by itself' }, steps: { ar: 'بتتحسب أول ما تفتح صفحة المهام.', en: 'Counted when you open the missions page.' } },
  open_hero: { href: '/heroes', action: { ar: 'روح للأبطال', en: 'Go to heroes' }, steps: { ar: 'افتح صفحة أي بطل.', en: 'Open any hero page.' } },
  view_counter: { href: '/counters', action: { ar: 'روح للكاونترات', en: 'Go to counters' }, steps: { ar: 'اختار بطل من القايمة وافتح الكاونتر بتاعه. كل بطل بمرة.', en: 'Pick a hero from the list to open his counters. Each hero counts once.' } },
  save_build: { href: '/builds/create', action: { ar: 'اعمل بيلد', en: 'Create a build' }, steps: { ar: 'اختار البطل والأيتمز، وبعدها دوس حفظ.', en: 'Pick the hero and items, then save.' } },
  share_build: { href: '/builds', action: { ar: 'روح للبيلدات', en: 'Go to builds' }, steps: { ar: 'افتح أي بيلد ودوس مشاركة.', en: 'Open any build and tap share.' } },
  complete_draft: { href: '/draft', action: { ar: 'ابدأ درافت', en: 'Start a draft' }, steps: { ar: 'كمّل الـ 10 أبطال: 5 لتيمك و5 للعدو. البانات مش شرط.', en: 'Fill all 10 picks: 5 for your team and 5 for the enemy. Bans are optional.' } },
  tournament_match_played: { href: '/tournaments', action: { ar: 'روح للبطولات', en: 'Go to tournaments' }, steps: { ar: 'سجّل في بطولة مفتوحة والعب مبارياتك.', en: 'Join an open tournament and play your matches.' } },
  verify_profile: { href: '/account/verify', action: { ar: 'وثّق حسابك', en: 'Verify your account' }, steps: { ar: 'ابعت 3 صور من حسابك في اللعبة، وبتتحسب بعد موافقة الإدارة.', en: 'Send three screenshots of your game account; it counts once the team approves.' } },
};

/** Null for a kind of mission this version does not know yet, so a new one never breaks the page. */
export const missionGuide = (key: string): MissionGuide | null => (MISSION_GUIDES as Partial<Record<string, MissionGuide>>)[key] ?? null;
