import { redirect } from 'next/navigation';

import { StatusPill } from '@/components/EsportsUi';
import { endChallengeAction, openChallengeAction } from '@/features/challenges/actions';
import { loadChallenges } from '@/features/challenges/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type Pair = readonly [ar: string, en: string];
const INPUT = 'mt-1 w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink';
const LABEL = 'block text-xs font-semibold text-muted';
const NOTICES: Record<string, Pair> = {
  opened: ['التحدي ظهر للاعيبة.', 'Players can see the challenge now.'],
  settled: ['النتيجة اتعلنت والكوينز وصلت للي جاوبوا صح.', 'The result is out, and those who were right got their Coins.'],
  cancelled: ['التحدي اتلغى من غير كوينز.', 'Cancelled. Nobody was paid.'],
};
const ERRORS: Record<string, Pair> = {
  bad_question: ['السؤال من 5 لـ 140 حرف.', 'The question: 5 to 140 characters.'],
  bad_options: ['اكتب اختيارين لأربعة، مختلفين، وكل واحد لحد 40 حرف.', 'Two to four different choices, up to 40 characters each.'],
  bad_coins: ['الكوينز من 1 لـ 50.', 'Coins: 1 to 50.'],
  bad_minutes: ['المدة من دقيقة لـ 60 دقيقة.', 'Time: 1 to 60 minutes.'],
  bad_choice: ['اختار الإجابة الصح الأول.', 'Choose the right answer first.'],
  still_open: ['فيه تحدي مفتوح. اقفله الأول.', 'One is still open. End it first.'],
  daily_limit: ['10 تحديات في اليوم بالكتير.', 'Ten challenges a day at most.'],
  not_found: ['التحدي ده خلص خلاص. حدّث الصفحة.', 'It has already ended. Refresh the page.'],
};
const STATUS = { open: ['شغال', 'Open'], settled: ['خلص', 'Ended'], cancelled: ['اتلغى', 'Cancelled'] } as const satisfies Record<string, Pair>;

export default async function ChallengesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [, { locale }, db] = await Promise.all([requireAdmin(), getI18n(), createSupabaseServerClient()]);
  if (!db) redirect('/not-configured');
  const tr = (p: Pair) => p[locale === 'ar' ? 0 : 1];
  const sp = await searchParams;
  const loaded = await loadChallenges(db);
  if (!loaded.ok) return <div className="card p-6 text-sm text-danger">{tr(['مقدرناش نحمّل البيانات. حدّث الصفحة وجرّب تاني.', 'Could not load. Refresh and try again.'])}</div>;
  const { rows, counts } = loaded.data;
  const open = rows.find((r) => r.status === 'open');
  const notice = typeof sp.notice === 'string' ? NOTICES[sp.notice] : undefined;

  return (
    <div className="space-y-6">
      <div className="page-head">
        <h1 className="text-2xl font-bold text-ink">{tr(['تحدي اللايف', 'Live challenge'])}</h1>
        <p className="mt-1 text-sm text-muted">{tr(['وانت لايف، اسأل سؤال أو توقع. اللي يجاوب صح ياخد كوينز. الكوينز على الإجابة، مش على المشاهدة.', 'While you are live, ask a question or a prediction. Those who are right get Coins. Coins are for the answer, not for watching.'])}</p>
      </div>
      {notice ? <div role="status" className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">{tr(notice)}</div> : null}
      {typeof sp.error === 'string' ? <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">{tr(ERRORS[sp.error] ?? ['حصلت مشكلة ومتحفظش حاجة.', 'Something went wrong and nothing was saved.'])}</div> : null}

      {open ? (
        <form action={endChallengeAction} className="card-gold space-y-4 p-5">
          <input type="hidden" name="id" value={open.id} />
          <h2 className="text-lg font-bold text-ink">{open.question}</h2>
          <p className="text-xs text-muted">{tr([`${open.coins} كوين للإجابة الصح · الإجابات بتقفل `, `${open.coins} Coins for the right answer · answers close at `])}<bdi>{new Date(open.closes_at).toLocaleTimeString(locale, { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' })}</bdi></p>
          <fieldset className="space-y-2">
            <legend className={LABEL}>{tr(['إيه الإجابة الصح؟', 'Which answer is right?'])}</legend>
            {open.options.map((o, i) => (
              <label key={o} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm text-ink">
                <input type="radio" name="correct" value={i + 1} />
                <span className="flex-1">{o}</span>
                <span className="text-xs text-muted">{tr([`${counts[i] ?? 0} إجابة`, `${counts[i] ?? 0} answers`])}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-gold text-xs">{tr(['اعلن النتيجة ووزّع الكوينز', 'Announce and pay'])}</button>
          </div>
        </form>
      ) : (
        <form action={openChallengeAction} className="card space-y-3 p-5">
          <label className={LABEL}>{tr(['السؤال', 'Question'])}<input name="question" required minLength={5} maxLength={140} placeholder={tr(['مين هيكسب الجيم ده؟', 'Who wins this game?'])} className={INPUT} /></label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => <label key={n} className={LABEL}>{tr([`اختيار ${n}${n > 2 ? ' (اختياري)' : ''}`, `Choice ${n}${n > 2 ? ' (optional)' : ''}`])}<input name="option" required={n <= 2} maxLength={40} className={INPUT} /></label>)}
            <label className={LABEL}>{tr(['كوينز للإجابة الصح (لحد 50)', 'Coins for the right answer (up to 50)'])}<input name="coins" type="number" required min={1} max={50} defaultValue={20} className={INPUT} /></label>
            <label className={LABEL}>{tr(['وقت الإجابة بالدقايق', 'Minutes to answer'])}<input name="minutes" type="number" required min={1} max={60} defaultValue={3} className={INPUT} /></label>
          </div>
          <button type="submit" className="btn-gold text-xs">{tr(['ابدأ التحدي', 'Start'])}</button>
        </form>
      )}
      {open ? (
        <form action={endChallengeAction}>
          <input type="hidden" name="id" value={open.id} />
          <button type="submit" name="correct" value="cancel" className="px-3 py-2 text-xs font-semibold text-danger">{tr(['الغي التحدي من غير كوينز', 'Cancel without paying'])}</button>
        </form>
      ) : null}

      {rows.some((r) => r.status !== 'open') ? (
        <ul className="card divide-y divide-line p-5">
          {rows.filter((r) => r.status !== 'open').map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1 text-ink">{r.question}{r.correct ? <span className="text-muted">{` · ${r.options[r.correct - 1]}`}</span> : null}</span>
              {r.status === 'settled' ? <span className="text-xs text-muted">{tr([`${r.winners ?? 0} كسبوا × ${r.coins} كوين`, `${r.winners ?? 0} winners × ${r.coins} Coins`])}</span> : null}
              <StatusPill tone={r.status === 'settled' ? 'win' : 'muted'}>{tr(STATUS[r.status])}</StatusPill>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
