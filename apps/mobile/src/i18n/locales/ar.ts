import type { TranslationShape } from './en';

/**
 * Arabic (RTL) UI strings. English game terms (EXP Lane, Gold Lane, KDA, Buff/Nerf)
 * are kept in Latin script on purpose so Egyptian players recognise them instantly.
 */
const ar: TranslationShape = {
  common: {
    appName: 'ABOUELELA MAP',
    tagline: 'رفيقك في MLBB — الأبطال، الكاونترات، الأيتمز والدرافت.',
    retry: 'حاول مرة أخرى',
    seeAll: 'عرض الكل',
    close: 'إغلاق',
    cancel: 'إلغاء',
    search: 'بحث',
    loading: 'جارِ التحميل…',
    comingSoon: 'قريباً',
    available: 'متاح',
    disclaimer: 'ABOUELELA MAP منصة مستقلة من صنع المجتمع وغير تابعة أو معتمدة من Moonton.',
    errorTitle: 'حدث خطأ ما',
    errorBody: 'تعذّر تحميل هذا المحتوى. تحقق من الاتصال وحاول مرة أخرى.',
    emptyTitle: 'لا يوجد شيء هنا بعد',
    source: 'المصدر',
    patch: 'الباتش',
  },
  home: {
    heroesDesc: 'كل الأبطال بالمهارات والنصايح والبيلدات المقترحة.',
  },
  tabs: {
    home: 'الرئيسية',
    heroes: 'الأبطال',
    compete: 'المنافسة',
    explore: 'استكشف',
    profile: 'حسابي',
  },
  compete: {
    title: 'المنافسة',
    subtitle: 'اكسب الدرافت قبل ما الماتش يبدأ.',
    counters: 'كاونتر الأبطال',
    countersDesc: 'اختار أي بطل للخصم واعرف مين بيكاونتره — وليه.',
    draft: 'مساعد الدرافت',
    draftDesc: 'حدد فريقك والخصم والـ Bans واحصل على اقتراحات Pick و Ban مع الشرح.',
    compare: 'مقارنة الأبطال',
    compareDesc: 'قارن بين بطلين جنب بعض واعرف مين أقوى في المواجهة.',
  },
  explore: {
    title: 'استكشف',
    subtitle: 'أدلة لكل جزء في الماب.',
    items: 'الأيتمز والمعدات',
    itemsDesc: 'الإحصائيات، الـ Passive، مسار البناء وإمتى تشتري (أو لأ).',
    emblems: 'الإمبلم',
    emblemsDesc: 'أنهي إمبلم يناسب كل دور وكل بطل.',
    spells: 'الـ Battle Spells',
    spellsDesc: 'Flicker و Retribution و Execute وإمتى تختارهم.',
    lanes: 'الأدوار واللاينات',
    lanesDesc: 'EXP و Gold و Mid و Jungle و Roam: الروتيشن والأهداف.',
    builds: 'البيلدات',
    buildsDesc: 'تصفح، اعمل وشارك بيلدات الأبطال.',
  },
  profile: {
    title: 'حسابي',
    guest: 'لاعب زائر',
    guestBody: 'أنت بتتصفح كزائر. كل معلومات اللعبة شغالة من غير حساب.',
    settings: 'الإعدادات',
    language: 'اللغة',
    languageHint: 'التطبيق هيعيد التشغيل علشان يطبّق اتجاه القراءة.',
    about: 'عن التطبيق',
    version: 'الإصدار',
    dataNotice: 'بيانات اللعبة تحريرية أو من المجتمع ومكتوب عليها رقم الباتش.',
  },
  language: {
    ar: 'العربية',
    en: 'English',
    switching: 'جارِ تطبيق اللغة…',
  },
  roles: {
    tank: 'تانك',
    fighter: 'فايتر',
    assassin: 'أساسن',
    mage: 'ميدج',
    marksman: 'ماركسمان',
    support: 'سابورت',
  },
  lanes: {
    exp: 'EXP Lane',
    gold: 'Gold Lane',
    mid: 'Mid Lane',
    jungle: 'Jungle',
    roam: 'Roam',
  },
  difficulty: {
    easy: 'سهل',
    medium: 'متوسط',
    hard: 'صعب',
  },
  dataSource: {
    editorial: 'تحريري',
    community: 'المجتمع',
  },
};

export default ar;
