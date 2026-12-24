import type { HeroRole } from '@abouelela/shared';

/** Animated plays on the academy map (400 × 400, our base bottom left). */
export type Spot = [x: number, y: number];
export type UnitId = 'tank' | 'fighter' | 'mage' | 'jungler' | 'marksman' | 'e1' | 'e2' | 'e3' | 'e4' | 'e5';

export const UNITS: Record<UnitId, { role: HeroRole; enemy: boolean; name: string }> = {
  tank: { role: 'tank', enemy: false, name: 'التانك' },
  fighter: { role: 'fighter', enemy: false, name: 'الفايتر' },
  mage: { role: 'mage', enemy: false, name: 'الميد' },
  jungler: { role: 'assassin', enemy: false, name: 'الجانجلر' },
  marksman: { role: 'marksman', enemy: false, name: 'الرامي' },
  e1: { role: 'tank', enemy: true, name: 'تانك الخصم' },
  e2: { role: 'fighter', enemy: true, name: 'فايتر الخصم' },
  e3: { role: 'mage', enemy: true, name: 'ميد الخصم' },
  e4: { role: 'assassin', enemy: true, name: 'جانجلر الخصم' },
  e5: { role: 'marksman', enemy: true, name: 'رامي الخصم' },
};

export interface PlayStep {
  text: string;
  /** Where units stand after this step. A unit that is not named stays where it was. */
  move: Partial<Record<UnitId, Spot>>;
  /** Units that die in this step. */
  down?: UnitId[];
  /** Place to look at. */
  focus?: Spot;
}

export interface Play {
  id: string;
  title: string;
  summary: string;
  steps: PlayStep[];
}

const TOP_PIT: Spot = [128, 118];
const BOTTOM_PIT: Spot = [272, 282];

export const PLAYS: Play[] = [
  {
    id: 'opening',
    title: 'أول دقيقتين',
    summary: 'كل واحد يروح فين من أول ما الجيم يبدأ.',
    steps: [
      { text: 'الكل بيبدأ من القاعدة. الفايتر فوق، الميد في النص، والرامي تحت.', move: { tank: [92, 330], fighter: [52, 300], mage: [100, 300], jungler: [84, 290], marksman: [110, 348] } },
      { text: 'الجانجلر ياخد أول باف، والتانك معاه يحميه ويكشف.', move: { jungler: [92, 232], tank: [120, 218], fighter: [52, 180], mage: [172, 228], marksman: [220, 348] }, focus: [92, 232] },
      { text: 'التانك يساعد الميد يخلّص موجته بسرعة.', move: { tank: [188, 226], mage: [184, 212], jungler: [104, 180], e3: [226, 176] } },
      { text: 'الميد والتانك بقوا فاضيين قبل خصمهم. دلوقتي ينزلوا يساعدوا.', move: { mage: [222, 250], tank: [238, 262], jungler: [180, 306] }, focus: [230, 256] },
      { text: 'قبل الدقيقة 2 الكل يقرّب من النهر عشان التيرتل.', move: { mage: [236, 268], tank: [256, 270], jungler: [244, 292], marksman: [262, 348] }, focus: BOTTOM_PIT },
    ],
  },
  {
    id: 'gank',
    title: 'الجانك الصح',
    summary: 'إزاي الجانجلر يدخل على لاين ويطلع بقتلة.',
    steps: [
      { text: 'رامي الخصم اتقدم لقدام وبعيد عن برجه. ده هدف كويس.', move: { marksman: [284, 348], tank: [262, 336], jungler: [180, 306], e5: [326, 346], e1: [346, 322] }, focus: [326, 346] },
      { text: 'الجانجلر يلف من النهر، مش من قدام، عشان محدش يشوفه.', move: { jungler: [262, 300] } },
      { text: 'يستنى في الحشيش ثانية، والرامي بتاعنا يرجع خطوة يشد الخصم.', move: { jungler: [312, 300], marksman: [270, 348], e5: [312, 348] }, focus: [316, 300] },
      { text: 'التانك يمسك الأول، وبعدها الجانجلر يقفل طريق الهروب.', move: { tank: [300, 342], jungler: [336, 330], e5: [316, 346] } },
      { text: 'القتلة اتعملت. ماتجروش ورا التانك، اضربوا البرج أو خدوا التيرتل.', move: { marksman: [330, 346], tank: [340, 322], jungler: [290, 290], e1: [348, 236] }, down: ['e5'], focus: BOTTOM_PIT },
    ],
  },
  {
    id: 'turtle',
    title: 'فايت التيرتل',
    summary: 'مين يقف فين، وإمتى الريتري.',
    steps: [
      { text: 'اوصلوا قبل التيرتل بشوية. التانك يكشف الحشيش اللي ناحية الخصم.', move: { tank: [300, 262], jungler: [256, 292], mage: [240, 276], fighter: [250, 312], marksman: [240, 330], e1: [326, 244], e4: [318, 262], e3: [336, 232] }, focus: BOTTOM_PIT },
      { text: 'الجانجلر يبدأ التيرتل، والرامي يضرب معاه من بعيد.', move: { jungler: [264, 274], marksman: [250, 300] } },
      { text: 'الخصم داخل يخطفها. التانك والفايتر يقفوا في طريقهم.', move: { tank: [296, 270], fighter: [290, 292], e1: [312, 262], e4: [304, 278] }, focus: [300, 274] },
      { text: 'الجانجلر عينه على الدم مش على القتال. الريتري لما الدم ينزل تحت رقمه.', move: { jungler: [270, 278], mage: [252, 268] }, focus: BOTTOM_PIT },
      { text: 'التيرتل بتاعتكم. جانجلر الخصم من غير ريتري، كمّلوا عليه.', move: { jungler: [292, 266], mage: [272, 262], marksman: [272, 292] }, down: ['e4'] },
    ],
  },
  {
    id: 'vision',
    title: 'كشف الأحراش',
    summary: 'تعدّي النهر من غير ما تتمسك.',
    steps: [
      { text: 'الميد عايز يروح فوق، بس جانجلر الخصم مختفي من الخريطة.', move: { mage: [178, 214], tank: [160, 232], e4: [136, 152] }, focus: [136, 152] },
      { text: 'لو الميد مشي لوحده هيتمسك هنا. أغلب الموت بيحصل كده.', move: { mage: [160, 180] }, focus: [140, 156] },
      { text: 'الصح: الميد يستنى، والتانك يدخل الحشيش الأول.', move: { mage: [180, 210], tank: [146, 166] } },
      { text: 'اتكشف. التانك يمسكه والميد يضرب من بعيد.', move: { tank: [138, 158], mage: [164, 190] }, focus: [136, 152] },
      { text: 'الطريق أمان. روحوا اللاين الفوقاني مع بعض.', move: { tank: [92, 96], mage: [100, 116] }, down: ['e4'], focus: [84, 100] },
    ],
  },
  {
    id: 'lord',
    title: 'اللورد وقفل الجيم',
    summary: 'من زق الجنب لحد البرج الأخير.',
    steps: [
      { text: 'ابدأوا بزق اللاين التحتاني، البعيد عن اللورد.', move: { fighter: [348, 236], tank: [150, 158], jungler: [142, 146], mage: [160, 172], marksman: [168, 190], e2: [348, 190] }, focus: [348, 214] },
      { text: 'الخصم بعت واحد يدافع تحت. عند اللورد بقيتوا 4 ضد 4 والفايتر راجع.', move: { e2: [348, 170], fighter: [316, 210], e1: [196, 96], e3: [214, 88], e4: [186, 84], e5: [230, 78] }, focus: TOP_PIT },
      { text: 'خدوا اللورد والتانك قدام. ماتبدأوش لو الجانجلر ميت.', move: { jungler: [134, 126], marksman: [122, 146], tank: [158, 104], mage: [140, 146] }, focus: TOP_PIT },
      { text: 'اللورد معاكم. ارجعوا اشتروا، وبعدها امشوا وراه مش قدامه.', move: { jungler: [186, 210], tank: [206, 194], mage: [180, 224], marksman: [170, 234], fighter: [220, 214] } },
      { text: 'ادخلوا مع اللورد والجنود، واضربوا البرج قبل الأبطال.', move: { tank: [290, 118], fighter: [280, 128], jungler: [276, 140], mage: [262, 136], marksman: [258, 150], e1: [318, 80], e3: [330, 66], e4: [334, 88], e5: [344, 72], e2: [326, 98] }, focus: [300, 100] },
    ],
  },
];

/** Units closer than this would cover each other on the screen. */
export const MIN_GAP = 29;

/** Pushes crowded units apart a little, always the same way, and keeps them on the map. */
function spread(spots: Spot[]): Spot[] {
  const out = spots.map(([x, y]): Spot => [x, y]);
  for (let pass = 0; pass < 80; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const [a, b] = [out[i]!, out[j]!];
        const dx = b[0] - a[0] || 0.1;
        const dy = b[1] - a[1];
        const d = Math.hypot(dx, dy);
        if (d >= MIN_GAP) continue;
        moved = true;
        const push = (MIN_GAP + 0.5 - d) / 2 / d;
        const keep = (v: number) => Math.max(20, Math.min(380, v));
        out[i] = [keep(a[0] - dx * push), keep(a[1] - dy * push)];
        out[j] = [keep(b[0] + dx * push), keep(b[1] + dy * push)];
      }
    }
    if (!moved) break;
  }
  return out;
}

/** Every unit's place and state after step `index`; units appear once a step names them. */
export function boardAt(play: Play, index: number): Partial<Record<UnitId, { at: Spot; down: boolean }>> {
  const board: Partial<Record<UnitId, { at: Spot; down: boolean }>> = {};
  for (const step of play.steps.slice(0, index + 1)) {
    for (const [id, at] of Object.entries(step.move) as [UnitId, Spot][]) board[id] = { at, down: false };
    for (const id of step.down ?? []) {
      const u = board[id];
      if (u) board[id] = { ...u, down: true };
    }
  }
  const ids = Object.keys(board) as UnitId[];
  const places = spread(ids.map((id) => board[id]!.at));
  ids.forEach((id, i) => {
    board[id] = { ...board[id]!, at: places[i]! };
  });
  return board;
}
