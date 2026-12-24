export type RoleSlug = "tank" | "fighter" | "mage" | "assassin" | "marksman";

export type Role = {
  slug: RoleSlug;
  name: string;
  latin: string;
  /** Poster ink sampled from the artwork, with the readable text colour on top of it. */
  ink: string;
  text: "light" | "dark";
  line: string;
  job: string;
  dos: string[];
  donts: string[];
  buy: string[];
  beats: string;
  losesTo: string;
  names: { game: string; name: string }[];
};

/** The game plan of a role is Pro content and comes from the server (premium_content). */
export type RolePlan = { phase: string; steps: string[] }[];

export const ROLES: Role[] = [
  {
    slug: "tank",
    name: "التانك",
    latin: "Tank",
    ink: "#1b5382",
    text: "light",
    line: "أول واحد يدخل وآخر واحد يخرج",
    job: "بتاخد الضرب مكان الفريق وبتمسك الخصم عشان الباقي يخلّص عليه. قوتك في التوقيت مش في الضرر.",
    dos: ["ادخل الأحراش قبل فريقك واكشفها", "افتح القتال لما الفريق قريب منك", "احمي الرامي لو القاتل داخل عليه"],
    donts: ["متدخلش لوحدك والفريق ورا", "متاخدش جنود الرامي أو وحوش الجانجل", "متطاردش هدف وتسيب الخط الخلفي"],
    buy: ["جزمة", "دم ودفاع حسب ضرر الخصم", "سلاح بيبطّأ الخصم", "دفاع من النوع التاني"],
    beats: "القاتل",
    losesTo: "الرامي في آخر الجيم",
    names: [
      { game: "Mobile Legends", name: "Roam" },
      { game: "Wild Rift", name: "Support" },
      { game: "Honor of Kings", name: "Roaming" },
    ],
  },
  {
    slug: "fighter",
    name: "الفايتر",
    latin: "Fighter",
    ink: "#f54a39",
    text: "dark",
    line: "يثبّت لاين كامل لوحده",
    job: "بتلعب أغلب الوقت لوحدك في لاين جانبي. بتستحمل شوية وبتضرب شوية، وبتضغط لحد ما الخصم يبعتلك اتنين.",
    dos: ["اتعلم إمتى خصمك مهاراته خلصت واضربه", "زق اللاين وبعدين روح للفريق", "اقطع الطريق على الرامي في القتال"],
    donts: ["متتخطاش النهر من غير رؤية", "متسيبش اللاين كل ما حد يقاتل", "متدخلش قبل التانك"],
    buy: ["سلاح ضرر بدري", "جزمة", "دم أو شفط دم", "دفاع حسب أقوى خصم"],
    beats: "التانك والساحر القريب",
    losesTo: "الرامي لو معاه مسافة",
    names: [
      { game: "Mobile Legends", name: "EXP Lane" },
      { game: "Wild Rift", name: "Baron Lane" },
      { game: "Honor of Kings", name: "Clash Lane" },
    ],
  },
  {
    slug: "mage",
    name: "الساحر",
    latin: "Mage",
    ink: "#0750ac",
    text: "light",
    line: "مهارتين صح ينهوا القتال",
    job: "ضررك كله في المهارات. بتلعب في الميد وبتوصل لأي لاين بسرعة، بس لو حد مسكك بتموت بسرعة.",
    dos: ["خلّص الموجة وروح ساعد لاين", "ارمي مهاراتك على اللي التانك مسكه", "اقف ورا التانك دايمًا"],
    donts: ["متضيّعش كل المهارات على الجنود", "متمشيش في الجانجل لوحدك", "متقربش قبل ما القاتل يبان"],
    buy: ["تقليل وقت المهارات", "جزمة", "قوة سحرية", "اختراق دفاع سحري"],
    beats: "الفايتر البطيء والتجمعات",
    losesTo: "القاتل",
    names: [
      { game: "Mobile Legends", name: "Mid Lane" },
      { game: "Wild Rift", name: "Mid Lane" },
      { game: "Honor of Kings", name: "Mid Lane" },
    ],
  },
  {
    slug: "assassin",
    name: "القاتل",
    latin: "Assassin",
    ink: "#32693f",
    text: "light",
    line: "يظهر ثانية ويختفي",
    job: "بتبدأ في الجانجل، بتجمع ذهب من الوحوش، وبعدين بتصطاد الساحر والرامي. وانت كمان اللي بتخطف الوحش الكبير.",
    dos: ["امشي على مسار ثابت في الجانجل", "هاجم لاين خصمه متقدم زيادة", "ادخل القتال متأخر ثانيتين"],
    donts: ["متبدأش القتال", "متهاجمش لاين خصمه تحت برجه", "متضيعش مهارة الخطف قبل الوحش الكبير"],
    buy: ["سلاح الجانجل", "ضرر جسدي", "اختراق دفاع", "سلاح نجاة"],
    beats: "الرامي والساحر",
    losesTo: "التانك بمهارات تثبيت",
    names: [
      { game: "Mobile Legends", name: "Jungle" },
      { game: "Wild Rift", name: "Jungle" },
      { game: "Honor of Kings", name: "Jungling" },
    ],
  },
  {
    slug: "marksman",
    name: "الرامي",
    latin: "Marksman",
    ink: "#e2ac20",
    text: "dark",
    line: "ضعيف في الأول ومرعب في الآخر",
    job: "أعلى ضرر مستمر في الفريق وأحسن واحد يكسر أبراج. محتاج وقت وذهب، وأي غلطة في مكانك بتموّتك.",
    dos: ["كل جندي بيفرق معاك، ركّز على الضربة الأخيرة", "اضرب واتحرك بين الضربات", "اضرب أقرب هدف آمن"],
    donts: ["متمشيش لوحدك بعد أول 10 دقايق", "متطاردش", "متقفش قدام الفريق عشان صورة حلوة"],
    buy: ["سلاح ضرر أساسي", "سرعة ضرب", "نسبة كريتيكال", "سلاح نجاة"],
    beats: "التانك",
    losesTo: "القاتل",
    names: [
      { game: "Mobile Legends", name: "Gold Lane" },
      { game: "Wild Rift", name: "Dragon Lane" },
      { game: "Honor of Kings", name: "Farm Lane" },
    ],
  },
];

export const getRole = (slug: string) => ROLES.find((r) => r.slug === slug);
