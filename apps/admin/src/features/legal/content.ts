import type { Locale } from '@/lib/i18n';

/**
 * Privacy policy and terms of use. They describe what the app does today: when a feature changes what
 * is collected, shared or kept, change the text here and raise LEGAL_VERSION in @abouelela/shared.
 */
export interface LegalSection {
  title: string;
  body: string[];
}
export interface LegalDocument {
  title: string;
  intro: string;
  sections: LegalSection[];
}

const privacyAr: LegalDocument = {
  title: 'سياسة الخصوصية',
  intro: 'MOBA PRO تطبيق مستقل للاعبي Mobile Legends، ومش تابع لـ Moonton. الصفحة دي بتوضح بنجمع إيه، وليه، وبنحتفظ بيه قد إيه.',
  sections: [
    { title: 'من غير حساب', body: [
      'تقدر تتصفح الأبطال والمعدات والكاونترات من غير تسجيل.',
      'بنسجل إحصائيات استخدام: رقم عشوائي للتثبيت، اسم الشاشة أو الحدث، نوع الجهاز (Android مثلًا) وإصدار التطبيق ووقت الحدث. الرقم ده مش مربوط باسمك.',
    ] },
    { title: 'لما تعمل حساب', body: [
      'بيانات الحساب: الإيميل، والباسورد (بيتخزن مشفّر ومحدش يقدر يقراه)، واسم العرض، والدولة، واللغة.',
      'البروفايل، لو حبيت تكمله: الصورة، النبذة، الرتبة، الرولات، الأبطال، وأوقات اللعب.',
      'حساب اللعبة: رقم اللاعب والسيرفر، ولقطة شاشة للتوثيق. إحنا مش بنطلب باسورد حساب اللعبة أبدًا.',
      'اللي بتعمله جوه التطبيق: البيلدات، الفرق، إعلانات LFG وطلبات الانضمام، البطولات والنتائج وصور الإثبات، الكوينز والـ XP، المتابعات، الحظر، البلاغات، ورسائل الدعم، ونتايج الدروس وجولات التدريب.',
      'لو فعّلت الإشعارات: رمز الإشعارات بتاع جهازك.',
      'بصمة مشفّرة لرقم جهازك (مش الرقم نفسه)، عشان كل موبايل ليه أكونتين بس. بتتمسح مع الحساب.',
      'وانت مسجّل دخول، إحصائيات الاستخدام والضغط على عروض الشركاء بيترتبطوا بحسابك.',
    ] },
    { title: 'بنستخدمها في إيه', body: [
      'تشغيل الحساب والبطولات والفرق، والتأكد من نتايج الماتشات، ومنع الغش والإساءة، والرد على الدعم، وتحسين التطبيق.',
      'مش بنبيع بياناتك، ومفيش إعلانات بتتبعك بين التطبيقات. مش بنجمع موقعك الجغرافي ولا جهات الاتصال.',
    ] },
    { title: 'مين يشوف إيه', body: [
      'كارت اللاعب (الاسم والصورة والمستوى والإحصائيات والنبذة) ظاهر للناس، وتقدر تخليه للمتابعين بس أو تخفيه من "الحساب والخصوصية".',
      'اسمك بيظهر للناس في البطولات والفرق وإعلانات LFG اللي انت مشترك فيها، حتى لو الكارت مخفي.',
      'لما تقدّم على تيم أو تدعي لاعب، الطرف التاني بس بيشوف اسمك وصورتك ورانكك وعدد مبارياتك الموثّق وأبطالك ورسالتك، حتى لو الكارت مخفي. رقمك في اللعبة والسيرفر بيظهروا له بعد القبول بس.',
      'المنشورات بعد الموافقة عليها والتعليقات بتظهر لكل الناس باسمك وصورتك، حتى لو الكارت مخفي. إحنا بنسجل إعجاباتك ومشاهداتك ومشاركاتك عشان العدادات، واللاعيبة بتشوف الأعداد بس.',
      'لقطات التوثيق وصور الإثبات خاصة: انت والمشرفين، وأطراف الماتش وحكامه لصور الماتش.',
      'الأفكار والتصميمات اللي بتبعتها وصورها خاصة: انت والمشرفين بس.',
      'المشرفين يقدروا يشوفوا بيانات الحساب عشان الدعم ومراجعة البلاغات.',
    ] },
    { title: 'خدمات بنعتمد عليها', body: [
      'Supabase (قاعدة البيانات والملفات، سيرفرات أيرلندا)، وVercel (الموقع ده)، وExpo (التحديثات وتوصيل الإشعارات)، وGoogle (توصيل الإشعارات على أندرويد ورسائل الإيميل).',
      'تقارير الأعطال، لو مفعّلة في إصدارك، بتروح لـ Sentry: تفاصيل العطل ورقم حسابك الداخلي من غير اسم أو إيميل.',
      'لما تفتح عرض شريك بتروح لموقعه، وسياسة الخصوصية بتاعته هي اللي بتطبق هناك.',
    ] },
    { title: 'بنحتفظ بيها قد إيه', body: [
      'بيانات الحساب والملفات: طول ما الحساب موجود. لما تمسح الحساب بتتمسح هي والملفات اللي رفعتها.',
      'طلبات الانضمام للتيمات: 60 يوم.',
      'إحصائيات الاستخدام: 180 يوم. بعد مسح الحساب بتفضل من غير أي ربط بيك لحد ما المدة تخلص.',
      'الضغطات على عروض الشركاء بتفضل كأعداد، ومن غير ربط بحسابك بعد ما تمسحه.',
      'النسخ الاحتياطية اليومية: ممكن بياناتك تفضل فيها لحد 7 أيام بعد المسح.',
      'سجل قرارات المشرفين بيفضل موجود للأمان، وممكن يكون فيه قرار اتاخد على حسابك.',
    ] },
    { title: 'حقوقك', body: [
      'تقدر تشوف بياناتك وتعدلها من البروفايل، وتطلب نسخة منها أو تعترض على استخدامها من الدعم.',
      'تقدر تمسح الحساب في أي وقت من التطبيق أو من صفحة مسح الحساب على الموقع ده.',
    ] },
    { title: 'السن', body: ['التطبيق مش للأطفال أقل من 13 سنة. لو عمرك أقل من 18 لازم موافقة ولي أمرك. لو عرفنا إن طفل أقل من 13 عمل حساب هنمسحه.'] },
    { title: 'التغييرات', body: ['لو غيّرنا السياسة هنحدّث التاريخ فوق، ولو التغيير مهم هنبلغك في التطبيق.'] },
  ],
};

const privacyEn: LegalDocument = {
  title: 'Privacy policy',
  intro: 'MOBA PRO is an independent app for Mobile Legends players and is not affiliated with Moonton. This page explains what we collect, why, and how long we keep it.',
  sections: [
    { title: 'Without an account', body: [
      'You can browse heroes, items and counters without signing up.',
      'We record usage statistics: a random install number, the screen or event name, the platform (such as Android), the app version and the time. The number is not linked to your name.',
    ] },
    { title: 'With an account', body: [
      'Account: e-mail, password (stored hashed, nobody can read it), display name, country and language.',
      'Profile, if you fill it in: photo, bio, rank, roles, heroes and play times.',
      'Game account: player ID, server and a screenshot for verification. We never ask for your game password.',
      'What you do in the app: builds, teams, LFG posts and join requests, tournaments, results and proof images, Coins and XP, follows, blocks, reports, support messages, lesson results and training rounds.',
      'If you turn notifications on: your device\'s notification token.',
      'A one-way code made from your phone\'s id (not the id itself), because each phone can have two accounts. It is deleted with the account.',
      'While you are signed in, usage statistics and clicks on partner offers are linked to your account.',
    ] },
    { title: 'What we use it for', body: [
      'Running accounts, tournaments and teams, checking match results, preventing cheating and abuse, answering support and improving the app.',
      'We do not sell your data and there are no ads that track you across apps. We do not collect your location or contacts.',
    ] },
    { title: 'Who sees what', body: [
      'Your player card (name, photo, level, statistics, bio) is public. You can limit it to followers or hide it in "Account & privacy".',
      'Your name is shown in the tournaments, teams and LFG posts you take part in, even when your card is hidden.',
      'When you apply to a team or invite a player, only the other side sees your name, photo, rank, verified matches, heroes and message, even when your card is hidden. Your in-game ID and server are shown to that player only after "accepted".',
      'Approved posts, and comments, are shown to everyone with your name and photo, even when your card is hidden. We record your likes, views and shares for the counters; players see only the totals.',
      'Verification screenshots and proof images are private: you and moderators, plus the players and referees of the match for match images.',
      'Ideas and designs you send, and their pictures, are private: only you and moderators.',
      'Moderators can see account data to give support and review reports.',
    ] },
    { title: 'Services we rely on', body: [
      'Supabase (database and files, servers in Ireland), Vercel (this website), Expo (updates and notification delivery) and Google (Android notification delivery and e-mail).',
      'Crash reports, if enabled in your version, go to Sentry: the error details and your internal account number, without your name or e-mail.',
      'Opening a partner offer takes you to their site, where their own privacy policy applies.',
    ] },
    { title: 'How long we keep it', body: [
      'Account data and files: while the account exists. Deleting the account deletes them, including the files you uploaded.',
      'Team join requests: 60 days.',
      'Usage statistics: 180 days. After you delete your account they stay, without any link to you, until that period ends.',
      'Clicks on partner offers are kept as counts, with no link to your account once you delete it.',
      'Daily backups: your data may remain in them for up to 7 days after deletion.',
      'The log of moderator decisions is kept for security and may include a decision about your account.',
    ] },
    { title: 'Your rights', body: [
      'You can see and change your data in your profile, and ask support for a copy or object to how it is used.',
      'You can delete your account at any time in the app or on the account deletion page of this site.',
    ] },
    { title: 'Age', body: ['The app is not for children under 13. If you are under 18 you need a parent or guardian\'s consent. If we learn that a child under 13 has an account, we delete it.'] },
    { title: 'Changes', body: ['If we change this policy we update the date above, and tell you in the app when the change matters.'] },
  ],
};

const termsAr: LegalDocument = {
  title: 'شروط الاستخدام',
  intro: 'باستخدامك لـ MOBA PRO انت موافق على الشروط دي.',
  sections: [
    { title: 'التطبيق', body: [
      'MOBA PRO منصة مستقلة وغير رسمية. Mobile Legends: Bang Bang وصور اللعبة وأسماؤها ملك Moonton.',
      'بيانات الأبطال والميتا للاسترشاد ومصدرها مكتوب جنبها، وممكن تتأخر عن آخر باتش.',
    ] },
    { title: 'حسابك', body: ['حساب واحد لكل لاعب وببيانات صحيحة. انت مسؤول عن الباسورد. لازم يكون عمرك 13 سنة على الأقل، وبموافقة ولي أمرك لو أقل من 18.'] },
    { title: 'ممنوع', body: [
      'الإساءة أو التهديد أو العنصرية أو المحتوى الجنسي، في الاسم أو الصورة أو النبذة أو الفريق أو إعلانات LFG أو أي مكان تاني.',
      'الغش، أو صور ونتايج مزيفة، أو انتحال شخصية، أو السبام والنصب، أو بيع وشراء الحسابات.',
      'محاولة اختراق التطبيق أو التلاعب بالكوينز أو البطولات.',
    ] },
    { title: 'البلاغات والإشراف', body: [
      'تقدر تبلّغ عن أي لاعب أو إعلان أو فريق، وتحظر أي لاعب. البلاغات بيراجعها شخص، مش قرار آلي.',
      'المخالفة ممكن تؤدي لحذف المحتوى أو إيقاف الحساب مؤقتًا أو نهائيًا. لو شايف القرار غلط، ابعت للدعم وهنراجعه.',
    ] },
    { title: 'المحتوى بتاعك', body: ['المحتوى اللي بتكتبه أو ترفعه بيفضل ملكك، وبتسمحلنا نعرضه جوه التطبيق عشان الخدمة تشتغل. ارفع بس اللي ليك حق فيه.'] },
    { title: 'الكوينز والبطولات', body: [
      'الكوينز بتتكسب من اللعب والمهام. ملهاش قيمة مالية، ومش بتتباع ولا بتتحول ولا بتتسحب فلوس.',
      'الاشتراك في البطولات مجاني. الجوايز من الرعاة وبشروط كل بطولة، وقرار الحكم بيتراجع من خلال الاعتراض داخل التطبيق.',
    ] },
    { title: 'الشركاء', body: ['عروض المتاجر مسؤولية المتجر نفسه، والشراء بيتم عنده بره التطبيق.'] },
    { title: 'المسؤولية', body: ['بنحاول الخدمة تفضل شغالة ودقيقة، لكن بنقدمها زي ما هي وممكن تقف أو تتغير. الشروط دي مش بتلغي أي حق ليك في القانون.'] },
  ],
};

const termsEn: LegalDocument = {
  title: 'Terms of use',
  intro: 'By using MOBA PRO you agree to these terms.',
  sections: [
    { title: 'The app', body: [
      'MOBA PRO is an independent, unofficial platform. Mobile Legends: Bang Bang, its artwork and its names belong to Moonton.',
      'Hero and meta data is guidance with its source shown next to it, and may lag behind the latest patch.',
    ] },
    { title: 'Your account', body: ['One account per player, with true information. You are responsible for your password. You must be at least 13, with a parent or guardian\'s consent if you are under 18.'] },
    { title: 'Not allowed', body: [
      'Abuse, threats, racism or sexual content in names, photos, bios, teams, LFG posts or anywhere else.',
      'Cheating, fake results or screenshots, impersonation, spam, scams, or buying and selling accounts.',
      'Trying to break into the app or tamper with Coins or tournaments.',
    ] },
    { title: 'Reports and moderation', body: [
      'You can report any player, post or team, and block any player. A person reviews reports; decisions are not automatic.',
      'A violation can lead to removed content or a temporary or permanent suspension. If you think a decision is wrong, contact support and we will review it.',
    ] },
    { title: 'Your content', body: ['What you write or upload stays yours. You allow us to show it in the app so the service can work. Upload only what you have the right to use.'] },
    { title: 'Coins and tournaments', body: [
      'Coins are earned by playing and completing missions. They have no money value and cannot be sold, transferred or cashed out.',
      'Tournaments are free to enter. Prizes come from sponsors under each tournament\'s rules, and a referee decision can be challenged with a dispute in the app.',
    ] },
    { title: 'Partners', body: ['Store offers are the responsibility of the store, and you buy from them outside the app.'] },
    { title: 'Liability', body: ['We try to keep the service running and accurate, but it is provided as is and may stop or change. These terms do not remove any right you have by law.'] },
  ],
};

export const LEGAL: Record<'privacy' | 'terms', Record<Locale, LegalDocument>> = {
  privacy: { ar: privacyAr, en: privacyEn },
  terms: { ar: termsAr, en: termsEn },
};

/** Public contact address (owner, 2026-12-24). */
export const CONTACT_EMAIL = 'MobaProTQ@gmail.com';

export const contactLabel = (locale: Locale) => (locale === 'ar' ? 'للتواصل:' : 'Contact:');
