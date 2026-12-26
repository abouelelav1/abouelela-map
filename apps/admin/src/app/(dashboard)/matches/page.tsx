import { redirect } from 'next/navigation';

import { StatusPill } from '@/components/EsportsUi';
import { addMatchAction, addVideosAction, changeVideoAction, deleteMatchAction, retryMatchAction, reviewMatchAction } from '@/features/matches/actions';
import { isWaiting, LANES, showTime, type Hero, type MatchStatus, type Side, type VideoStatus } from '@/features/matches/domain/matches';
import { loadHeroes, loadMatches, loadVideos, type MatchRow, type VideoRow } from '@/features/matches/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const INPUT = 'w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink';
const LABEL = 'block text-xs font-semibold text-muted';
type Pair = readonly [ar: string, en: string];
type Tr = (pair: Pair) => string;

const STATUS: Record<MatchStatus, Pair> = {
  queued: ['مستني دوره', 'Waiting its turn'],
  draft: ['بيقرا الدرافت', 'Reading the draft'],
  play: ['بيحلل الجيم', 'Reading the game'],
  check: ['بيتأكد من اللحظات', 'Checking the moments'],
  review: ['جاهز للمراجعة', 'Ready to review'],
  approved: ['متوافق عليه', 'Approved'],
  rejected: ['مرفوض', 'Rejected'],
  failed: ['ماكملش', 'Failed'],
};
const TONE = { queued: 'muted', draft: 'purple', play: 'purple', check: 'purple', review: 'gold', approved: 'win', rejected: 'live', failed: 'live' } as const satisfies Record<MatchStatus, string>;
const KIND: Record<string, Pair> = { fight: ['فايت', 'Fight'], objective: ['Lord / Turtle', 'Lord / Turtle'], tower: ['برج', 'Tower'], rotation: ['روتيشن', 'Rotation'], mistake: ['غلطة', 'Mistake'], ending: ['النهاية', 'Ending'] };
const SEEN: Record<string, Pair> = { right: ['اتأكد من الصورة', 'Seen in the video'], partly: ['اتصلح بعد المراجعة', 'Corrected'], wrong: ['كان غلط واتكتب من جديد', 'Was wrong, rewritten'], not_shown: ['مش باين في الفيديو', 'Not visible'] };
const SEEN_TONE = { right: 'win', partly: 'gold', wrong: 'live', not_shown: 'muted' } as const;
const LANE: Record<string, Pair> = { exp: ['EXP', 'EXP'], gold: ['Gold', 'Gold'], mid: ['Mid', 'Mid'], jungle: ['Jungle', 'Jungle'], roam: ['Roam', 'Roam'], unknown: ['مش معروف', 'Unknown'] };
const NOTICES: Record<string, Pair> = {
  added: ['الماتش اتضاف. التحليل بياخد كام دقيقة، وحدّث الصفحة تشوف النتيجة.', 'Added. It takes a few minutes; refresh to see the result.'],
  videos_added: ['الفيديوهات دخلت الطابور. هتتقسم وتتحلل لوحدها، ويوصلك إشعار لما كل فيديو يخلص.', 'The videos are in the queue. They are split and read by themselves, and you get a notification when each one is done.'],
  approved: ['اتوافق عليه، ودروسه ظهرت للاعيبة في المدرب الذكي.', 'Approved. Its lessons now show to players in the AI coach.'],
  rejected: ['اترفض.', 'Rejected.'],
  retried: ['هيتحلل تاني من الأول.', 'It will be read again.'],
  deleted: ['اتمسح.', 'Deleted.'],
};
const ERRORS: Record<string, Pair> = {
  bad_video: ['حط لينك فيديو يوتيوب عام.', 'Paste a public YouTube video link.'],
  bad_title: ['الاسم من 3 لـ 140 حرف.', 'Title: 3 to 140 characters.'],
  bad_time: ['الوقت بالشكل ده: 12:45 أو 1:02:30', 'Times look like 12:45 or 1:02:30'],
  bad_order: ['الترتيب: بداية الدرافت، بعدها بداية الجيم، بعدها نهايته.', 'The order is draft start, game start, game end.'],
  bad_draft_length: ['الدرافت أطول من 20 دقيقة. راجع التوقيت.', 'The draft is over 20 minutes. Check the times.'],
  bad_game_length: ['الجيم أطول من ساعة. ضيف كل جيم لوحده.', 'The game is over an hour. Add each game by itself.'],
  bad_source: ['لينك المصدر لازم يبدأ بـ https.', 'The source link must start with https.'],
  duplicate: ['الجيم ده مضاف قبل كده.', 'This game is already in the list.'],
  too_many: ['30 فيديو في المرة بالكتير.', '30 videos at a time at most.'],
  hero_twice: ['فيه بطل مكرر في الدرافت. صلحه الأول.', 'A hero is in the draft twice. Fix it first.'],
  unknown_hero: ['فيه بطل ناقص في الدرافت. اختاره الأول.', 'A hero is missing. Choose it first.'],
  picks_missing: ['لازم 5 أبطال لكل فريق.', 'Each team needs five heroes.'],
  no_moments: ['سيب لحظة واحدة على الأقل، أو ارفض التحليل.', 'Keep at least one moment, or reject the analysis.'],
  not_found: ['مش موجود أو حالته اتغيرت. حدّث الصفحة.', 'Not found, or its state changed. Refresh the page.'],
  forbidden: ['مش مسموحلك تعمل ده.', 'You are not allowed to do this.'],
};

/** What stopped a reading, in words. */
function trouble(error: string): Pair {
  if (error === 'not_public') return ['الفيديو مش عام أو اتمسح.', 'The video is not public, or it was removed.'];
  if (error === 'no_games') return ['مالقيناش جيمات فيه. لو فيه جيم، ضيفه بالتوقيت من تحت.', 'No games were found. If there is one, add it below with its times.'];
  if (error === 'no_key') return ['مفتاح جيمناي مش موجود. ضيف GEMINI_API_KEY في Supabase Secrets.', 'The Gemini key is missing. Add GEMINI_API_KEY to Supabase Secrets.'];
  if (error === 'no_draft') return ['مفيش درافت في الوقت اللي كتبته. امسح الجيم ده وضيفه بالتوقيت الصح.', 'There is no draft at the time you gave. Delete this game and add it with the right times.'];
  if (error === 'timeout') return ['جيمناي ماردش في 3 ساعات.', 'Gemini did not answer within 3 hours.'];
  if (error === 'bad_answer') return ['رد جيمناي مش مفهوم.', 'Gemini’s answer could not be read.'];
  if (/\b429\b|quota|exhausted|rate limit|per day/i.test(error)) return ['خلصت حصة جيمناي المجانية دلوقتي.', 'The free Gemini quota is used up for now.'];
  if (/\b40[13]\b|api key/i.test(error)) return ['جيمناي رفض المفتاح.', 'Gemini refused the key.'];
  return ['جيمناي ماقدرش يقرا الفيديو. اتأكد إنه عام والتوقيت صح.', 'Gemini could not read the video. Check that it is public and the times are right.'];
}

export default async function MatchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [, { locale }, db] = await Promise.all([requireAdmin(), getI18n(), createSupabaseServerClient()]);
  if (!db) redirect('/not-configured');
  const tr: Tr = (pair) => pair[locale === 'ar' ? 0 : 1];
  const sp = await searchParams;
  const [loaded, heroes, videos] = await Promise.all([loadMatches(db), loadHeroes(db), loadVideos(db)]);
  if (!loaded.ok) return <div className="card p-6 text-sm text-danger">{tr(['مقدرناش نحمّل البيانات. حدّث الصفحة وجرّب تاني.', 'Could not load. Refresh and try again.'])}</div>;
  const notice = typeof sp.notice === 'string' ? NOTICES[sp.notice] : undefined;

  return (
    <div className="space-y-6">
      <div className="page-head">
        <h1 className="text-2xl font-bold text-ink">{tr(['تحليل الماتشات', 'Match analysis'])}</h1>
        <p className="mt-1 text-sm text-muted">{tr(['جيمناي بيتفرج على الجيم ويطلع الدرافت واللحظات المهمة. راجعه وصلحه قبل ما توافق. اللاعيبة بيشوفوا اللحظات اللي وافقت عليها بس.', 'Gemini watches the game and gives the draft and the key moments. Check and correct it before you approve. Players see only the moments you approved.'])}</p>
      </div>
      {notice ? <div role="status" className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">{tr(notice)}</div> : null}
      {typeof sp.error === 'string' ? <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">{tr(ERRORS[sp.error] ?? ['حصلت مشكلة ومتحفظش حاجة.', 'Something went wrong and nothing was saved.'])}</div> : null}

      <form action={addVideosAction} className="card space-y-3 p-5">
        <h2 className="font-bold text-ink">{tr(['ضيف فيديوهات كاملة', 'Add whole videos'])}</h2>
        <label className={LABEL}>{tr(['لينكات يوتيوب، كل لينك في سطر', 'YouTube links, one on each line'])}<textarea name="links" required rows={4} dir="ltr" className={`mt-1 ${INPUT}`} /></label>
        <p className="text-xs text-muted">{tr(['بنقسم الفيديو لجيمات ونحللها لوحدنا. لو حصة جيمناي المجانية خلصت، الطابور بيستنى ويكمل لوحده.', 'Each video is split into games and read by itself. When the free Gemini quota is used up, the queue waits and goes on.'])}</p>
        <button type="submit" className="btn-gold text-xs">{tr(['ضيف للطابور', 'Add to the queue'])}</button>
      </form>
      {videos.length ? <ul className="card divide-y divide-line p-5">{videos.map((v) => <VideoLine key={v.id} row={v} tr={tr} />)}</ul> : null}

      <details className="card p-5">
      <summary className="cursor-pointer font-bold text-ink">{tr(['ضيف جيم واحد بالتوقيت', 'Add one game with its times'])}</summary>
      <form action={addMatchAction} className="mt-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className={LABEL}>{tr(['لينك يوتيوب', 'YouTube link'])}<input name="video" type="url" required dir="ltr" className={`mt-1 ${INPUT}`} /></label>
          <label className={LABEL}>{tr(['اسم الماتش', 'Match name'])}<input name="title" required minLength={3} maxLength={140} placeholder="MPL ID S18 Final, game 7" className={`mt-1 ${INPUT}`} /></label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label className={LABEL}>{tr(['بداية الدرافت', 'Draft starts'])}<input name="draft_start" required dir="ltr" placeholder="3:20" className={`mt-1 ${INPUT}`} /></label>
          <label className={LABEL}>{tr(['بداية الجيم', 'Game starts'])}<input name="game_start" required dir="ltr" placeholder="11:45" className={`mt-1 ${INPUT}`} /></label>
          <label className={LABEL}>{tr(['نهاية الجيم', 'Game ends'])}<input name="game_end" required dir="ltr" placeholder="32:10" className={`mt-1 ${INPUT}`} /></label>
        </div>
        <label className={LABEL}>{tr(['مصدر مكتوب للدرافت والنتيجة (اختياري)', 'Written source for the draft and result (optional)'])}<input name="source" type="url" dir="ltr" className={`mt-1 ${INPUT}`} /></label>
        <p className="text-xs text-muted">{tr(['التوقيت من الفيديو نفسه. لو الفيديو فيه كذا جيم، ضيف كل جيم لوحده.', 'Times are on the video itself. If it holds several games, add each one by itself.'])}</p>
        <button type="submit" className="btn-gold text-xs">{tr(['حلل', 'Analyse'])}</button>
      </form>
      </details>

      {loaded.data.length === 0 ? <div className="card-plain p-6 text-sm text-muted">{tr(['لسه مفيش ماتشات.', 'No matches yet.'])}</div> : null}
      {loaded.data.map((row) => <MatchCard key={row.id} row={row} heroes={heroes} tr={tr} open={sp.open === row.id || row.status === 'review'} />)}
    </div>
  );
}

const VIDEO_STATUS: Record<VideoStatus, Pair> = { queued: ['مستني دوره', 'Waiting its turn'], scan: ['بيتقسم لجيمات', 'Being split'], split: ['اتقسم', 'Split'], failed: ['ماكملش', 'Failed'] };
const VIDEO_TONE = { queued: 'muted', scan: 'purple', split: 'win', failed: 'live' } as const satisfies Record<VideoStatus, string>;
function VideoLine({ row, tr }: { row: VideoRow; tr: Tr }) {
  const button = (action: 'retry' | 'delete', label: string) => <button type="submit" name="action" value={action} className={`px-3 py-2 text-xs font-semibold ${action === 'delete' ? 'text-danger' : 'text-gold-hi'}`}>{label}</button>;
  return (
    <li className="flex flex-wrap items-center gap-3 py-2 text-sm">
      <a href={`https://www.youtube.com/watch?v=${row.video_id}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold text-ink"><bdi>{row.title ?? row.video_id}</bdi></a>
      {row.games ? <span className="text-xs text-muted">{tr([`${row.games} جيم`, `${row.games} games`])}</span> : null}
      <StatusPill tone={VIDEO_TONE[row.status]}>{tr(VIDEO_STATUS[row.status])}</StatusPill>
      <form action={changeVideoAction} className="flex">
        <input type="hidden" name="id" value={row.id} />
        {row.status === 'failed' ? button('retry', tr(['جرّب تاني', 'Try again'])) : null}
        {button('delete', tr(['امسح', 'Delete']))}
      </form>
      {row.error ? <p className="w-full text-xs text-muted">{tr(trouble(row.error))}{row.status === 'failed' ? null : tr([' هنجرب تاني لوحدنا.', ' Trying again by itself.'])}</p> : null}
    </li>
  );
}

function MatchCard({ row, heroes, tr, open }: { row: MatchRow; heroes: Hero[]; tr: Tr; open: boolean }) {
  const watch = (at: number) => `https://www.youtube.com/watch?v=${row.video_id}&t=${at}s`;
  return (
    <details open={open} className="card p-5">
      <summary className="flex cursor-pointer flex-wrap items-center gap-3">
        <span className="font-bold text-ink">{row.title}</span>
        <StatusPill tone={TONE[row.status]}>{tr(STATUS[row.status])}</StatusPill>
      </summary>
      <div className="mt-4 space-y-5">
        <p className="flex flex-wrap gap-4 text-xs font-semibold text-gold-hi">
          <a href={watch(row.draft_start)} target="_blank" rel="noreferrer">{tr(['الدرافت', 'Draft'])} {showTime(row.draft_start)}</a>
          <a href={watch(row.game_start)} target="_blank" rel="noreferrer">{tr(['الجيم', 'Game'])} {showTime(row.game_start)}</a>
          {row.source_url ? <a href={row.source_url} target="_blank" rel="noreferrer">{tr(['المصدر المكتوب', 'Written source'])}</a> : null}
        </p>
        {isWaiting(row.status) ? <p className="text-sm text-muted">{row.error ? tr(trouble(row.error)) + tr([' هنجرب تاني لوحدنا.', ' Trying again by itself.']) : tr(['شغال عليه. حدّث الصفحة بعد دقيقتين.', 'Working on it. Refresh in two minutes.'])}</p> : null}
        {row.status === 'failed' && row.error ? <p className="text-sm text-danger">{tr(trouble(row.error))} <bdi className="text-xs text-muted">{row.error}</bdi></p> : null}

        {row.status === 'failed' && row.draft ? <Doubts items={row.draft.unsure} tr={tr} /> : null}
        {row.draft && row.status !== 'failed' && !isWaiting(row.status) ? (
          <form action={reviewMatchAction} className="space-y-4">
            <input type="hidden" name="id" value={row.id} />
            {row.draft.problems.map((p) => <p key={p} className="text-sm font-semibold text-danger">{tr(ERRORS[p] ?? [p, p])}</p>)}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SideFields side="blue" value={row.draft.blue} heroes={heroes} tr={tr} />
              <SideFields side="red" value={row.draft.red} heroes={heroes} tr={tr} />
            </div>
            {row.error?.startsWith('check_failed') ? <p className="text-sm font-semibold text-gold-hi">{tr(['المراجعة التانية ماكملتش. راجع اللحظات بنفسك من الفيديو.', 'The second look did not finish. Check the moments on the video yourself.'])}</p> : null}
            <Doubts items={[...row.draft.unsure, ...(row.play?.unsure ?? [])]} tr={tr} />
            {row.play ? (
              <>
                <p className="text-sm font-bold text-ink">
                  {tr(['الفايز: ', 'Winner: '])}
                  <bdi>{row.play.winner === 'unknown' ? tr(['مش معروف', 'unknown']) : row.draft[row.play.winner].team || tr(row.play.winner === 'blue' ? ['الأزرق', 'blue'] : ['الأحمر', 'red'])}</bdi>
                  {row.play.kills.blue !== null && row.play.kills.red !== null ? tr([` · الكيلات: الأزرق ${row.play.kills.blue}، الأحمر ${row.play.kills.red}`, ` · Kills: blue ${row.play.kills.blue}, red ${row.play.kills.red}`]) : null}
                </p>
                <ol className="space-y-3">
                  {row.play.moments.map((m, i) => (
                    <li key={i} className="card-plain p-4 text-sm">
                      <div className="mb-2 flex flex-wrap items-center gap-3 text-xs">
                        <label className="flex items-center gap-2 font-semibold text-ink"><input type="checkbox" name="keep" value={i} defaultChecked={m.seen !== 'wrong' && m.seen !== 'not_shown'} />{tr(['احتفظ بيها', 'Keep'])}</label>
                        {m.seen ? <StatusPill tone={SEEN_TONE[m.seen]}>{tr(SEEN[m.seen]!)}</StatusPill> : null}
                        {m.confidence ? <span className="text-muted">{tr([`ثقته ${m.confidence} من 10`, `${m.confidence}/10 sure`])}</span> : null}
                        {m.at >= 0 ? <a href={watch(row.game_start + Math.max(0, (m.t ?? m.at) - 10))} target="_blank" rel="noreferrer" className="font-semibold text-gold-hi">{tr(['شوفها', 'Watch'])}</a> : null}
                      </div>
                      <p className="font-bold text-ink"><bdi className="text-gold-hi">{m.at >= 0 ? showTime(m.at) : '—'}</bdi> · {tr(KIND[m.kind] ?? [m.kind, m.kind])}: {m.ar}</p>
                      <p className="mt-1 text-muted">{tr(['ليه: ', 'Why: '])}{m.why}</p>
                      <p className="mt-1 text-success">{tr(['الدرس: ', 'Lesson: '])}{m.lesson}</p>
                      {m.was ? <p className="mt-1 text-xs text-muted">{tr(['كان مكتوب: ', 'Before: '])}{m.was}</p> : null}
                    </li>
                  ))}
                </ol>
                <ul className="list-disc space-y-1 ps-5 text-sm text-ink">{row.play.lessons.map((l, i) => <li key={i}>{l}</li>)}</ul>
              </>
            ) : null}
            <label className={LABEL}>{tr(['ملاحظة (اختياري)', 'Note (optional)'])}<input name="note" maxLength={1000} defaultValue={row.review_note ?? ''} className={`mt-1 ${INPUT}`} /></label>
            {row.play ? (
              <div className="flex gap-3">
                <button type="submit" name="decision" value="approve" className="btn-gold text-xs">{tr(['موافق على الدرافت والتحليل', 'Approve draft and analysis'])}</button>
                <button type="submit" name="decision" value="reject" className="btn-esports text-xs">{tr(['ارفض', 'Reject'])}</button>
              </div>
            ) : null}
          </form>
        ) : null}

        <div className="flex gap-3 border-t border-line pt-4">
          {row.status === 'failed' || row.status === 'rejected' || row.status === 'review' ? <form action={retryMatchAction}><input type="hidden" name="id" value={row.id} /><button type="submit" className="btn-esports text-xs">{tr(['حلله تاني', 'Read again'])}</button></form> : null}
          <form action={deleteMatchAction}><input type="hidden" name="id" value={row.id} /><button type="submit" className="px-3 py-2 text-xs font-semibold text-danger">{tr(['امسح', 'Delete'])}</button></form>
        </div>
      </div>
    </details>
  );
}

function Doubts({ items, tr }: { items: string[]; tr: Tr }) {
  if (!items.length) return null;
  return (
    <div className="rounded-xl border border-gold/40 p-3 text-sm text-ink">
      <p className="font-bold">{tr(['جيمناي مش متأكد من:', 'Gemini is not sure about:'])}</p>
      <ul className="list-disc ps-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

function SideFields({ side, value, heroes, tr }: { side: 'blue' | 'red'; value: Side; heroes: Hero[]; tr: Tr }) {
  const pick = (name: string, slug: string | null | undefined, label: string, required: boolean) => (
    <select name={name} defaultValue={slug ?? ''} aria-label={label} required={required} className={INPUT}>
      <option value="">{tr(['اختار بطل', 'Choose a hero'])}</option>
      {heroes.map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}
    </select>
  );
  return (
    <fieldset className={`space-y-2 rounded-xl border p-4 ${side === 'blue' ? 'border-sky-500/50' : 'border-danger/50'}`}>
      <legend className="px-2 text-sm font-bold text-ink">{tr(side === 'blue' ? ['الفريق الأزرق', 'Blue side'] : ['الفريق الأحمر', 'Red side'])}</legend>
      <input name={`${side}.team`} defaultValue={value.team} aria-label={tr(['اسم الفريق', 'Team name'])} className={INPUT} />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="grid grid-cols-3 gap-2">
          {pick(`${side}.pick.${i}`, value.picks[i]?.slug, `Pick ${i + 1}`, true)}
          <select name={`${side}.lane.${i}`} defaultValue={value.picks[i]?.lane ?? 'unknown'} aria-label={`Lane ${i + 1}`} className={INPUT}>{LANES.map((l) => <option key={l} value={l}>{tr(LANE[l]!)}</option>)}</select>
          <input name={`${side}.player.${i}`} defaultValue={value.picks[i]?.player ?? ''} aria-label={`Player ${i + 1}`} className={INPUT} />
        </div>
      ))}
      <p className={LABEL}>Bans</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[0, 1, 2, 3, 4].map((i) => <div key={i}>{pick(`${side}.ban.${i}`, value.bans[i]?.slug, `Ban ${i + 1}`, false)}</div>)}</div>
    </fieldset>
  );
}
