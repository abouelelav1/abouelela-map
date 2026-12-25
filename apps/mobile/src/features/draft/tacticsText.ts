import type { TFunction } from 'i18next';

import type { Clause, Need, Risk, SynergyKind, WinPlan } from '@/domain/draft/tactics';
import type { FitTag } from '@/domain/draft/fit';
import type { Job } from '@/domain/draft/traits';

type Pair = { ar: string; en: string };
type Locale = keyof Pair;

export const NEED_NAMES: Record<Need, Pair> = {
  front: { ar: 'فرونت لاين', en: 'Frontline' },
  cc: { ar: 'تحكم (CC)', en: 'Crowd control' },
  engage: { ar: 'فتح الفايت', en: 'Engage' },
  magic: { ar: 'ضرر ماجيك', en: 'Magic damage' },
  physical: { ar: 'ضرر فيزيكال', en: 'Physical damage' },
  dps: { ar: 'ضرر مستمر', en: 'Steady damage' },
  peel: { ar: 'حماية الكاري', en: 'Protection' },
  scaling: { ar: 'قوة آخر الجيم', en: 'Late game' },
};
const NEED_CLAUSE: Record<Need, Pair> = {
  front: { ar: 'يقف قدام الفريق كفرونت لاين', en: 'gives you a frontline' },
  cc: { ar: 'يكمل نقص الـ CC', en: 'adds the crowd control you lack' },
  engage: { ar: 'يقدر يفتح الفايت', en: 'can start fights' },
  magic: { ar: 'يضيف ضرر ماجيك ناقص الفريق', en: 'brings the magic damage you lack' },
  physical: { ar: 'يضيف ضرر فيزيكال ناقص الفريق', en: 'brings the physical damage you lack' },
  dps: { ar: 'يدي ضرر مستمر للأبراج واللورد', en: 'brings steady damage for towers and Lord' },
  peel: { ar: 'يحمي الكاري', en: 'protects your carry' },
  scaling: { ar: 'يقوي الفريق في آخر الجيم', en: 'makes the late game stronger' },
};
const SYNERGY_CLAUSE: Record<SynergyKind, Pair> = {
  setup: { ar: 'يجمع الخصم عشان {ally} يفجرهم', en: 'groups them up for {ally} to finish' },
  follow: { ar: 'يكمل على تجميعة {ally}', en: 'follows up when {ally} groups them' },
  guard: { ar: 'يحمي {ally} وهو بيدي ضرر', en: 'keeps {ally} alive while dealing damage' },
  guarded: { ar: 'يلعب براحته في حماية {ally}', en: 'plays freely under the protection of {ally}' },
  ride: { ar: 'يدخل بدرع {ally} عليه', en: 'dives with the shield of {ally}' },
  pick: { ar: 'يصطاد مع {ally}: واحد يمسك والتاني يخلص', en: 'hunts with {ally}: one holds, the other kills' },
  sustain: { ar: 'يطول الفايت مع {ally}', en: 'outlasts them together with {ally}' },
};
const OPENER: Record<Extract<Job, 'engage' | 'lock' | 'aoe' | 'peel' | 'dps' | 'burst'>, Pair> = {
  engage: { ar: 'بداية آمنة: بيفتح الفايت مع أي تشكيلة', en: 'a safe opener that starts fights for any lineup' },
  lock: { ar: 'بيمسك أي حد، فصعب يتكاونتر بدري', en: 'holds anyone, which is hard to counter early' },
  aoe: { ar: 'تحكم على مجموعة بينفع مع أي تشكيلة', en: 'area control that suits any lineup' },
  peel: { ar: 'بيحمي أي كاري هتاخده بعده', en: 'protects whichever carry you take next' },
  dps: { ar: 'ضرر ثابت تبني عليه الفريق', en: 'steady damage to build a team around' },
  burst: { ar: 'بيقتل الأهداف الطرية من بدري', en: 'kills soft targets early' },
};
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

function clause(c: Clause, locale: Locale, name: (id: string) => string, t: TFunction): string {
  const ar = locale === 'ar';
  switch (c.kind) {
    case 'need': return NEED_CLAUSE[c.need][locale];
    case 'protect': return ar ? `يحمي ${name(c.ally)} من ${name(c.from)}` : `protects ${name(c.ally)} from ${name(c.from)}`;
    case 'lane': return ar ? `ياخد ${t(`lanes.${c.lane}`)} الفاضي` : `takes the open ${t(`lanes.${c.lane}`)}`;
    case 'lane_win': return ar ? `أقوى من ${name(c.foe)} في اللاين` : `beats ${name(c.foe)} in lane`;
    case 'counter': return ar ? `كاونتر لـ ${name(c.foe)}` : `counters ${name(c.foe)}`;
    case 'lock_mobile': return ar ? `يمسك ${name(c.foe)} قبل ما يهرب` : `holds ${name(c.foe)} before the escape`;
    case 'reach': return ar ? `يوصل لـ ${name(c.foe)} اللي من غير حماية` : `reaches ${name(c.foe)}, who has no protection`;
    case 'tame_heal': return ar ? `يقتل أسرع من هيل ${name(c.foe)}` : `kills faster than ${name(c.foe)} heals`;
    case 'break_poke': return ar ? `يدخل على ${name(c.foe)} قبل ما يضربكم من بعيد` : `closes in before ${name(c.foe)} pokes you down`;
    case 'cleanse': return ar ? `يلغي تحكم ${name(c.foe)} الجماعي` : `cancels the area control of ${name(c.foe)}`;
    case 'shred': return ar ? `يكسر التانكات زي ${name(c.foe)}` : `melts tanks like ${name(c.foe)}`;
    case 'synergy': return fill(SYNERGY_CLAUSE[c.how][locale], { ally: name(c.ally) });
    case 'flex': return ar ? 'بيلعب أكتر من لاين فبيخبي خطتك' : 'plays several lanes, which hides your plan';
    case 'opener': return OPENER[c.job as keyof typeof OPENER][locale];
  }
}

/** The one-sentence reason: the two strongest points; the lane alone only when there is nothing better. */
export function reasonOf(clauses: readonly Clause[], locale: Locale, name: (id: string) => string, t: TFunction): string {
  const better = clauses.filter((c) => c.kind !== 'lane');
  const list = (better.length ? better : clauses).slice(0, 2).map((c) => clause(c, locale, name, t));
  if (!list.length) return locale === 'ar' ? 'اختيار مقبول، بس مابيحلش مشكلة عندك.' : 'Playable, but it solves nothing for you.';
  const s = list.join(locale === 'ar' ? ' و' : ' and ');
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
}
/** Further points under the sentence. */
export const pointsOf = (clauses: readonly Clause[], locale: Locale, name: (id: string) => string, t: TFunction): string[] => {
  const better = clauses.filter((c) => c.kind !== 'lane' && c.kind !== 'synergy');
  const first = clauses.filter((c) => c.kind !== 'lane').slice(0, 2);
  return better.filter((c) => !first.includes(c)).slice(0, 2).map((c) => { const s = clause(c, locale, name, t); return s.charAt(0).toUpperCase() + s.slice(1); });
};

export const TAG_NAMES: Record<FitTag, Pair> = {
  engage: { ar: 'بداية فايت', en: 'Engage' },
  cc: { ar: 'تحكم CC', en: 'CC' },
  peel: { ar: 'حماية الرامي', en: 'Protects the carry' },
  front: { ar: 'فرونت لاين', en: 'Frontline' },
  heal: { ar: 'هيل ودروع', en: 'Heals and shields' },
  burst: { ar: 'ضرر مفاجئ', en: 'Burst' },
  dps: { ar: 'ضرر مستمر', en: 'Steady damage' },
  dive: { ar: 'دخول على الخلفي', en: 'Dives the back line' },
  poke: { ar: 'ضرر من بعيد', en: 'Damage from range' },
  push: { ar: 'ضغط لاينات', en: 'Lane pressure' },
  shred: { ar: 'بيكسر التانكات', en: 'Melts tanks' },
  mobile: { ar: 'حركة سريعة', en: 'Mobile' },
  magic: { ar: 'ضرر ماجيك', en: 'Magic damage' },
  late: { ar: 'قوي آخر الجيم', en: 'Late game' },
};

export const SYNERGY_NAMES: Record<SynergyKind, Pair> = {
  setup: { ar: 'تجميع وتفجير', en: 'Setup + burst' },
  follow: { ar: 'تجميع وتفجير', en: 'Setup + burst' },
  guard: { ar: 'حماية', en: 'Protection' },
  guarded: { ar: 'حماية', en: 'Protection' },
  ride: { ar: 'درع ودخول', en: 'Shield + dive' },
  pick: { ar: 'صيد', en: 'Pick-off' },
  sustain: { ar: 'صمود', en: 'Sustain' },
};

export function riskOf(r: Risk, locale: Locale, name: (id: string) => string): string {
  const ar = locale === 'ar';
  switch (r.kind) {
    case 'lane_taken': return ar ? 'اللاين بتاعه متاخد خلاص' : 'that lane is already taken';
    case 'lane_lose': return ar ? `${name(r.foe)} أقوى منه في اللاين` : `loses the lane to ${name(r.foe)}`;
    case 'countered': return ar ? `${name(r.foe)} كاونتر ليه` : `countered by ${name(r.foe)}`;
    case 'gets_locked': return ar ? `الخصم معاه تحكم مباشر زي ${name(r.foe)}` : `they have targeted control, like ${name(r.foe)}`;
    case 'gets_dived': return ar ? `${name(r.foe)} هيوصله ومفيش حد يحميه` : `exposed to ${name(r.foe)} with nobody to protect`;
    case 'all_damage': return ar ? `كل ضرركم هيبقى ${r.type === 'magic' ? 'ماجيك' : 'فيزيكال'} وسهل يتقفل` : `all your damage becomes ${r.type}, which is easy to block`;
    case 'too_many_carries': return ar ? 'كتير لاعيبة محتاجين حماية' : 'too many heroes who need protection';
  }
}

export const PLANS: Record<WinPlan, { name: Pair; how: Pair; stop: Pair }> = {
  wombo: {
    name: { ar: 'فايت جماعي (تجميع وتفجير)', en: 'Team fight (group and burst)' },
    how: { ar: 'استنوا ممر ضيق حوالين التيرتل أو اللورد، وافتحوا كلكم في نفس اللحظة.', en: 'Wait for a narrow path at Turtle or Lord, and go in all at once.' },
    stop: { ar: 'ماتقفوش جنب بعض، وادخلوا من أكتر من زاوية.', en: 'Do not stand together, and come from more than one angle.' },
  },
  protect: {
    name: { ar: 'حماية الكاري', en: 'Protect the carry' },
    how: { ar: 'خلوا الكاري يضرب بأمان. مفيش فايت وهو مش موجود.', en: 'Let the carry shoot in safety. No fight without the carry.' },
    stop: { ar: 'ادخلوا على الكاري من الجنب بعد ما مهارات الحماية تتصرف.', en: 'Reach the carry from the side once the protective skills are used.' },
  },
  pick: {
    name: { ar: 'صيد لاعب لوحده', en: 'Pick off lone heroes' },
    how: { ar: 'اكشفوا الأحراش واستنوا لاعب ماشي لوحده، وبعدها خدوا هدف.', en: 'Hold bushes, wait for a lone hero, then take an objective.' },
    stop: { ar: 'امشوا مع بعض، ومحدش يعدي النهر لوحده.', en: 'Move together, and nobody crosses the river alone.' },
  },
  split: {
    name: { ar: 'ضغط لاين جانبي (Split-push)', en: 'Split-push' },
    how: { ar: 'واحد يضغط لاين بعيد والأربعة يهددوا في الناحية التانية من غير فايت.', en: 'One pushes a far lane while four threaten the other side without fighting.' },
    stop: { ar: 'ابدأوا فايت 5 ضد 4 أول ما لاعب الضغط يبان بعيد.', en: 'Force five against four as soon as the pusher shows far away.' },
  },
  poke: {
    name: { ar: 'ضرر من بعيد (Poke)', en: 'Poke and siege' },
    how: { ar: 'نزلوا دمهم قبل الفايت، وماتدخلوش إلا وهما أقل من النص.', en: 'Wear them down first, and only go in when they are below half.' },
    stop: { ar: 'افتحوا بسرعة وماتقفوش قدامهم تتضربوا.', en: 'Engage quickly instead of standing in their range.' },
  },
  dive: {
    name: { ar: 'دخول على الصف الخلفي (Dive)', en: 'Dive the back line' },
    how: { ar: 'اتفقوا على هدف واحد وادخلوا عليه كلكم من أكتر من ناحية.', en: 'Agree on one target and go in together from several sides.' },
    stop: { ar: 'خلوا التحكم للي يدخل على الكاري، مش لتانكهم.', en: 'Keep control skills for whoever dives your carry, not for their tank.' },
  },
  front_to_back: {
    name: { ar: 'فايت منظم من قدام لورا', en: 'Front to back' },
    how: { ar: 'التانك قدام، والكل يضرب أقرب هدف لحد ما يقع.', en: 'Tank in front, and everyone hits the closest target until it falls.' },
    stop: { ar: 'ابعدوا عن فايت طويل وجهاً لوجه، ودوروا على صيدة.', en: 'Avoid a long face-to-face fight, and look for a pick.' },
  },
};
