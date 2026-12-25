import { redirect } from 'next/navigation';

import { StatKpiCard } from '@/components/EsportsUi';
import { saveGameAction, saveRewardAction, saveSliceAction } from '@/features/arcade/actions';
import { coinsPerDay, PRIZE_MAX, type CoachReward, type Game } from '@/features/arcade/domain/arcade';
import { loadArcade } from '@/features/arcade/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const INPUT = 'mt-1 w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink';
const LABEL = 'block text-xs font-semibold text-muted';
type Pair = readonly [ar: string, en: string];
const NAMES: Record<Game, Pair> = {
  shadow: ['خمن البطل من الظل', 'Guess the shadow'],
  skill: ['اختبار المهارات', 'Skill quiz'],
  item: ['خمن الأيتم من الباسيف', 'Guess the item'],
  counter: ['تحدي الكاونتر السريع', 'Speed counter'],
  reaction: ['سرعة رد الفعل', 'Reaction tap'],
  memory: ['ذاكرة البطاقات', 'Memory match'],
};
const COACH: Record<CoachReward['kind'], Pair> = {
  map: ['قرار صح على الخريطة (أول مرة لكل موقف)', 'Right decision on the map (first time per situation)'],
  test: ['مستوى جديد في بطل (الـ XP لكل مستوى)', 'New level with a hero (XP is per level)'],
};
const FOCUS: Record<string, Pair> = { combo: ['الكومبو', 'Combos'], timing: ['التوقيت', 'Timing'], map: ['قراءة الخريطة', 'Map reading'], farm: ['الفارم', 'Farming'], positioning: ['التمركز', 'Positioning'] };
const ERRORS: Record<string, Pair> = {
  bad_number: [`اكتب أرقام صحيحة لحد ${PRIZE_MAX}. وزن الجايزة من 1.`, `Use whole numbers up to ${PRIZE_MAX}. A weight starts at 1.`],
  forbidden: ['مش مسموحلك تعمل ده.', 'You are not allowed to do this.'],
};

export default async function ArcadeAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const tr = (pair: Pair) => pair[isAr ? 0 : 1];
  const sp = await searchParams;
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const loaded = await loadArcade(db);
  if (!loaded.ok) return <div className="card p-6 text-sm text-danger">{tr(['مقدرناش نحمّل البيانات. حدّث الصفحة وجرّب تاني.', 'Could not load. Refresh and try again.'])}</div>;
  const { games, wheel, stats, shopCoins, rewards, coach } = loaded.data;
  const daily = coinsPerDay(games, wheel);
  const total = wheel.reduce((s, w) => s + w.weight, 0);
  const days = daily ? Math.ceil(shopCoins / daily) : 0;

  return (
    <div className="space-y-6">
      <div className="card-highlight p-6">
        <h1 className="font-display text-2xl font-bold text-white">{tr(['ساحة الألعاب', 'Games arena'])}</h1>
        <p className="mt-1 text-sm text-purple-100/90">
          {tr([
            `اللاعب اللي بياخد كل جوايز اليوم بيكسب حوالي ${daily} كوين. كل حاجة بالكوينز في المتجر سعرها ${shopCoins}، يعني يشتريها كلها في ${days} يوم.`,
            `A player who takes every prize earns about ${daily} Coins a day. Everything sold for Coins costs ${shopCoins}, so they own it all in ${days} days.`,
          ])}
        </p>
      </div>
      {sp.notice === 'saved' ? <div role="status" className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">{tr(['اتحفظ، وشغال من دلوقتي.', 'Saved and in use now.'])}</div> : null}
      {typeof sp.error === 'string' ? <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">{tr(ERRORS[sp.error] ?? ['حصلت مشكلة ومتحفظش حاجة.', 'Something went wrong and nothing was saved.'])}</div> : null}

      <h2 className="font-display text-lg font-bold text-ink">{tr(['آخر 7 أيام', 'Last 7 days'])}</h2>
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatKpiCard title={tr(['لاعيبة', 'Players'])} value={stats.players} accent="purple" />
        <StatKpiCard title={tr(['لفات العجلة', 'Wheel spins'])} value={stats.spins} accent="gold" />
        <StatKpiCard title={tr(['صناديق اتفتحت', 'Chests opened'])} value={stats.chests} accent="green" />
        <StatKpiCard title={tr(['قطع نادرة', 'Rare pieces'])} value={stats.pieces} accent="gold" />
      </section>

      <h2 className="font-display text-lg font-bold text-ink">{tr(['الألعاب', 'Games'])}</h2>
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {games.map((g) => {
          const s = stats.games[g.slug];
          return (
            <form key={g.slug} action={saveGameAction} className={`${g.is_active ? 'card' : 'card-plain'} space-y-3 p-5`}>
              <input type="hidden" name="slug" value={g.slug} />
              <h3 className="font-bold text-ink">{tr(NAMES[g.slug])}</h3>
              <p className="text-xs text-muted">{s ? tr([`${s.rounds} جولة، ${s.players} لاعب، ${s.coins} كوين، متوسط النتيجة ${s.score}%`, `${s.rounds} rounds, ${s.players} players, ${s.coins} Coins, average score ${s.score}%`]) : tr(['محدش لعبها الأسبوع ده.', 'Not played this week.'])}</p>
              <div className="grid grid-cols-2 gap-3">
                <label className={LABEL}>{tr(['أقصى كوينز في اليوم', 'Coins per day'])}<input name="coins" type="number" min={0} max={PRIZE_MAX} required defaultValue={g.coins_per_day} className={INPUT} /></label>
                <label className={LABEL}>{tr(['أقصى XP في اليوم', 'XP per day'])}<input name="xp" type="number" min={0} max={PRIZE_MAX} required defaultValue={g.xp_per_day} className={INPUT} /></label>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" name="active" defaultChecked={g.is_active} />{tr(['مفتوحة للعب', 'Open to play'])}</label>
                <button type="submit" className="btn-gold text-xs">{tr(['حفظ', 'Save'])}</button>
              </div>
            </form>
          );
        })}
      </section>

      <h2 className="font-display text-lg font-bold text-ink">{tr(['العجلة اليومية', 'Daily wheel'])}</h2>
      <p className="text-sm text-muted">{tr(['اللاعب بيشوف نفس النسب دي في التطبيق.', 'Players see these same chances in the app.'])}</p>
      <section className="space-y-3">
        {wheel.map((w) => (
          <form key={w.slot} action={saveSliceAction} className="card-plain flex flex-wrap items-end gap-3 p-4">
            <input type="hidden" name="slot" value={w.slot} />
            <label className={`${LABEL} w-40`}>{tr(['الجايزة', 'Prize'])}
              <select name="kind" defaultValue={w.kind} className={INPUT}>
                <option value="coins">{tr(['كوينز', 'Coins'])}</option>
                <option value="xp">XP</option>
                <option value="piece">{tr(['قطعة نادرة', 'Rare piece'])}</option>
              </select>
            </label>
            <label className={`${LABEL} w-28`}>{tr(['الكمية', 'Amount'])}<input name="amount" type="number" min={0} max={PRIZE_MAX} defaultValue={w.amount} className={INPUT} /></label>
            <label className={`${LABEL} w-28`}>{tr(['الوزن', 'Weight'])}<input name="weight" type="number" min={1} max={1000} required defaultValue={w.weight} className={INPUT} /></label>
            <span className="pb-2 text-sm font-bold text-gold-hi">{((w.weight / total) * 100).toFixed(1)}%</span>
            <button type="submit" className="btn-esports text-xs">{tr(['حفظ', 'Save'])}</button>
          </form>
        ))}
      </section>

      <h2 className="font-display text-lg font-bold text-ink">{tr(['المدرب الذكي', 'AI coach'])}</h2>
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatKpiCard title={tr(['لاعيبة (7 أيام)', 'Players (7 days)'])} value={coach.players} accent="purple" />
        <StatKpiCard title={tr(['مواقف اتلعبت', 'Situations played'])} value={coach.situations} accent="gold" />
        <StatKpiCard title={tr(['اختبارات أبطال', 'Hero tests'])} value={coach.tests} accent="green" />
        <StatKpiCard title={tr(['كوينز اتدفعت', 'Coins paid'])} value={coach.coins} accent="gold" />
      </section>
      {Object.keys(coach.weak).length ? (
        <p className="text-sm text-muted">{tr(['أكتر نقاط ضعف عند اللاعيبة: ', 'Most common weak points: '])}{Object.entries(coach.weak).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${tr(FOCUS[f] ?? [f, f])} (${n})`).join(isAr ? '، ' : ', ')}</p>
      ) : null}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rewards.map((r) => (
          <form key={r.kind} action={saveRewardAction} className="card space-y-3 p-5">
            <input type="hidden" name="kind" value={r.kind} />
            <h3 className="font-bold text-ink">{tr(COACH[r.kind])}</h3>
            <div className="grid grid-cols-3 gap-3">
              <label className={LABEL}>{tr(['كوينز', 'Coins'])}<input name="coins" type="number" min={0} max={200} required defaultValue={r.coins} className={INPUT} /></label>
              <label className={LABEL}>XP<input name="xp" type="number" min={0} max={200} required defaultValue={r.xp} className={INPUT} /></label>
              <label className={LABEL}>{tr(['مرات في اليوم', 'Times a day'])}<input name="per_day" type="number" min={0} max={50} required defaultValue={r.per_day} className={INPUT} /></label>
            </div>
            <button type="submit" className="btn-gold text-xs">{tr(['حفظ', 'Save'])}</button>
          </form>
        ))}
      </section>
    </div>
  );
}
