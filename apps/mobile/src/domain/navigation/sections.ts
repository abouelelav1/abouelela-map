/**
 * Every section a player can open, in one list. Home shows the main ones and the "all sections" page
 * shows them all, so a new screen that is missing here fails a test instead of staying hidden.
 */
export type SectionGroup = 'play' | 'learn' | 'compete' | 'store' | 'account';

export interface AppSection {
  key: string;
  href: string;
  group: SectionGroup;
  ar: string;
  en: string;
}

const s = (group: SectionGroup, key: string, href: string, ar: string, en: string): AppSection => ({ group, key, href, ar, en });

export const APP_SECTIONS = [
  s('play', 'draft', '/draft', 'مساعد الدرافت', 'Draft assistant'),
  s('play', 'coach', '/coach', 'المدرب الذكي', 'AI coach'),
  s('learn', 'lessons', '/coach/lessons', 'دروس المحترفين', 'Pro match lessons'),
  s('play', 'arcade', '/arcade', 'ساحة الألعاب', 'Games arena'),
  s('play', 'retri', '/academy/train', 'تحدي الريتري', 'Retribution game'),
  s('play', 'community', '/community', 'المجتمع', 'Community'),
  s('learn', 'heroes', '/heroes', 'الأبطال', 'Heroes'),
  s('learn', 'meta', '/meta', 'أبطال الميتا', 'Meta heroes'),
  s('learn', 'tiers', '/tiers', 'ترتيب الأبطال', 'Tier list'),
  s('learn', 'patch', '/patch', 'الباتش الجديد', 'New patch'),
  s('learn', 'academy', '/academy', 'الأكاديمية', 'Academy'),
  s('learn', 'items', '/items', 'الأيتمز', 'Items'),
  s('learn', 'builds', '/builds', 'البيلدات', 'Builds'),
  s('learn', 'counters', '/counters', 'الكاونترات', 'Counters'),
  s('learn', 'compare', '/compare', 'مقارنة', 'Compare'),
  s('learn', 'emblems', '/emblems', 'الإمبلم', 'Emblems'),
  s('learn', 'spells', '/spells', 'السبلز', 'Spells'),
  s('learn', 'lanes', '/lanes', 'اللاينات', 'Lanes'),
  s('compete', 'tournaments', '/tournaments', 'البطولات', 'Tournaments'),
  s('compete', 'teams', '/teams', 'الفرق', 'Teams'),
  s('compete', 'lfg', '/lfg', 'دوّر على تيم', 'Find a team'),
  s('compete', 'lfg-requests', '/lfg/requests', 'طلبات التيمات', 'Team requests'),
  s('compete', 'leaderboard', '/leaderboard', 'ترتيب اللاعيبة', 'Leaderboard'),
  s('compete', 'missions', '/missions', 'المهام', 'Missions'),
  s('compete', 'achievements', '/achievements', 'الإنجازات', 'Achievements'),
  s('account', 'setup', '/setup', 'رانكك وأبطالك', 'Your rank and heroes'),
  s('store', 'cosmetics', '/cosmetics', 'متجر الستايل', 'Style shop'),
  s('store', 'stores', '/stores', 'المتاجر', 'Stores'),
  s('account', 'profile', '/profile', 'حسابي', 'My profile'),
  s('account', 'verify', '/account/verify', 'توثيق الحساب', 'Verification'),
  s('account', 'guide', '/guide', 'إزاي تستخدم التطبيق', 'How to use the app'),
  s('account', 'notifications', '/notifications', 'الإشعارات', 'Notifications'),
  s('account', 'search', '/search', 'البحث', 'Search'),
  s('account', 'support', '/support', 'الدعم الفني', 'Support'),
  s('account', 'settings', '/settings', 'الإعدادات', 'Settings'),
] as const satisfies readonly AppSection[];

export type SectionKey = (typeof APP_SECTIONS)[number]['key'];

export const SECTION_GROUPS: readonly { key: SectionGroup; ar: string; en: string }[] = [
  { key: 'play', ar: 'العب واتمرّن', en: 'Play and train' },
  { key: 'learn', ar: 'اتعلم وابني', en: 'Learn and build' },
  { key: 'compete', ar: 'المنافسة والجوايز', en: 'Compete and earn' },
  { key: 'store', ar: 'المتجر', en: 'Store' },
  { key: 'account', ar: 'حسابك', en: 'Your account' },
];

/** The four quick buttons on Home. */
export const HOME_TOOLS = ['academy', 'counters', 'builds', 'items'] as const;

export const sectionOf = (key: string): AppSection | undefined => APP_SECTIONS.find((x) => x.key === key);
