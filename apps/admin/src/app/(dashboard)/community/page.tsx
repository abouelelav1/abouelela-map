import { COMMUNITY_ROLE_LABELS, COMMUNITY_ROLES, formatDuration, PLATFORM_LABELS, youtubeThumbUrl, youtubeWatchUrl } from '@abouelela/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { StatusPill } from '@/components/EsportsUi';
import { Pager } from '@/components/Pager';
import { deletePictureAction, endStreamAction, reviewPostAction, saveGuideAction, saveStreamAction, setRoleAction, toggleGuideAction } from '@/features/community/actions';
import { parsePostStatus, parseSection, POST_FILTERS, type PostStatus, type Section } from '@/features/community/domain/community';
import { countPending, latestPatch, loadGuides, loadHeroOptions, loadPosts, loadStreams, POSTS_PAGE, type StoredGuide, type StoredStream } from '@/features/community/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { pageInfo, paginate, parsePage, withPage } from '@/lib/paging';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const INPUT = 'w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink';
const LABEL = 'mb-1 block text-xs font-semibold text-muted';

type Pair = readonly [ar: string, en: string];
type Tr = (pair: Pair) => string;
const SECTION: Record<Section, Pair> = { posts: ['المنشورات', 'Posts'], streams: ['اللايفات', 'Live streams'], guides: ['شروحات يوتيوب', 'YouTube guides'] };
const STATUS: Record<PostStatus, Pair> = { pending: ['مستني المراجعة', 'Waiting'], approved: ['منشور', 'Published'], rejected: ['مرفوض', 'Rejected'], removed: ['اتشال', 'Taken down'] };
const NOTICES: Record<string, Pair> = {
  approved: ['المنشور نزل، وصاحبه وصله إشعار.', 'Published. The author was notified.'],
  rejected: ['اترفض، وصاحبه وصله السبب.', 'Rejected. The author got the reason.'],
  removed: ['المنشور اتشال، وصاحبه وصله السبب.', 'Taken down. The author got the reason.'],
  file_deleted: ['الصورة اتمسحت.', 'Picture deleted.'],
  role: ['شارة اللاعب اتغيرت.', 'Badge changed.'],
  saved: ['اتحفظ، وظاهر في التطبيق خلال دقايق.', 'Saved. The app shows it within minutes.'],
  ended: ['اللايف اتقفل.', 'Stream ended.'],
};
const ERRORS: Record<string, Pair> = {
  bad_note: ['اكتب السبب (3–200 حرف). هيوصل لصاحب المنشور.', 'Write the reason (3–200). The author will see it.'],
  bad_name: ['اسم صانع المحتوى من 2 لـ 40 حرف.', 'Creator name: 2–40 characters.'],
  bad_link: ['لينك اللايف لازم يكون https من YouTube أو TikTok أو Twitch أو Facebook أو Kick.', 'The link must be https on YouTube, TikTok, Twitch, Facebook or Kick.'],
  bad_avatar: ['لينك الصورة لازم يبدأ بـ https.', 'The picture link must start with https.'],
  bad_title: ['العنوان 120 حرف بالكتير.', 'Title: up to 120 characters.'],
  bad_viewers: ['عدد المشاهدين رقم صحيح.', 'Viewers must be a whole number.'],
  bad_hours: ['المدة من 0.5 لـ 24 ساعة.', 'Duration: 0.5 to 24 hours.'],
  bad_video: ['حط لينك فيديو يوتيوب.', 'Paste a YouTube video link.'],
  bad_guide_title: ['العنوان من 3 لـ 140 حرف.', 'Title: 3–140 characters.'],
  bad_channel: ['اسم القناة من 2 لـ 60 حرف.', 'Channel name: 2–60 characters.'],
  bad_hero: ['اختار البطل من القايمة.', 'Choose the hero from the list.'],
  bad_patch: ['الباتش بالشكل ده: 2.2.38', 'Patch looks like 2.2.38'],
  bad_duration: ['المدة بالشكل ده: 12:45', 'Length looks like 12:45'],
  bad_order: ['الترتيب من 0 لـ 10000.', 'Order: 0–10000.'],
  duplicate: ['الفيديو ده مضاف قبل كده.', 'This video is already in the list.'],
  file_left: ['القرار اتسجل، بس ملف الصورة ماتمسحش. امسحه من تحت.', 'The decision is saved, but the picture file is still stored. Delete it below.'],
  forbidden: ['مش مسموحلك تعمل ده.', 'You are not allowed to do this.'],
  invalid: ['القرار ده مينفعش على الحالة دي. حدّث الصفحة.', 'Not possible in this state. Refresh the page.'],
  not_found: ['مش موجود. حدّث الصفحة.', 'Not found. Refresh the page.'],
};

export default async function CommunityAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [, { locale }, db] = await Promise.all([requireAdmin(), getI18n(), createSupabaseServerClient()]);
  const isAr = locale === 'ar';
  const tr: Tr = (pair) => pair[isAr ? 0 : 1];
  const sp = await searchParams;
  const section = parseSection(sp.section);
  const notice = typeof sp.notice === 'string' ? NOTICES[sp.notice] : undefined;
  const error = typeof sp.error === 'string' ? sp.error : null;
  const edit = typeof sp.edit === 'string' ? sp.edit : null;
  if (!db) redirect('/not-configured');
  const page = parsePage(sp.page);

  return (
    <div className="space-y-6">
      <div className="page-head">
        <h1 className="text-2xl font-bold text-ink">{tr(['المجتمع', 'Community'])}</h1>
        <p className="mt-1 text-sm text-muted">
          {tr(['مفيش منشور بيظهر للاعيبة قبل ما توافق عليه. اللايف بيختفي لوحده لما مدته تخلص.', 'No post is public before you approve it. A stream disappears by itself when its time ends.'])}
        </p>
      </div>
      {notice ? <div role="status" className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">{tr(notice)}</div> : null}
      {error ? <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">{tr(ERRORS[error] ?? ['حصلت مشكلة ومتحفظش حاجة. جرّب تاني.', 'Something went wrong and nothing was saved. Try again.'])}</div> : null}
      <nav className="flex flex-wrap gap-2" aria-label={tr(['الأقسام', 'Sections'])}>
        {(Object.keys(SECTION) as Section[]).map((s) => (
          <Link key={s} href={`/community?section=${s}`} aria-current={s === section ? 'page' : undefined} className={`rounded-xl border px-4 py-2 text-sm font-bold ${s === section ? 'border-primary/50 bg-primary/15 text-ink' : 'border-line text-muted'}`}>
            {tr(SECTION[s])}{s === 'posts' ? <Suspense fallback={null}><Pending db={db} /></Suspense> : null}
          </Link>
        ))}
      </nav>
      {section === 'posts' ? <Posts db={db} status={parsePostStatus(sp.status)} page={page} tr={tr} isAr={isAr} />
        : section === 'streams' ? <Streams db={db} tr={tr} isAr={isAr} page={page} edit={edit} open={error !== null} />
        : <Guides db={db} tr={tr} isAr={isAr} page={page} edit={edit} open={error !== null} />}
    </div>
  );
}

/** Counted beside the page, not before it. */
async function Pending({ db }: { db: SupabaseClient }) {
  const n = await countPending(db);
  return n ? <> ({n})</> : null;
}

/** The page that holds the row being edited, else the asked one. */
function pageWith<T extends { id: string }>(rows: readonly T[], edit: string | null, page: number, size: number) {
  const at = edit ? rows.findIndex((r) => r.id === edit) : -1;
  return paginate(rows, at >= 0 ? Math.floor(at / size) + 1 : page, size);
}

const LoadError = ({ tr }: { tr: Tr }) => <div className="card p-6 text-sm text-danger">{tr(['مقدرناش نحمّل البيانات. حدّث الصفحة وجرّب تاني.', 'Could not load. Refresh and try again.'])}</div>;
const Empty = ({ children }: { children: string }) => <div className="card-plain p-6 text-sm text-muted">{children}</div>;
const when = (iso: string, isAr: boolean) => new Date(iso).toLocaleString(isAr ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' });

async function Posts({ db, status, page, tr, isAr }: { db: SupabaseClient; status: PostStatus; page: number; tr: Tr; isAr: boolean }) {
  const loaded = await loadPosts(db, status, page);
  if (!loaded.ok) return <LoadError tr={tr} />;
  const { rows, total } = loaded.data;
  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2" aria-label={tr(['الحالة', 'Status'])}>
        {POST_FILTERS.map((s) => (
          <Link key={s} href={`/community?section=posts&status=${s}`} aria-current={s === status ? 'page' : undefined} className={`text-sm font-bold ${s === status ? 'text-gold-hi underline' : 'text-muted'}`}>{tr(STATUS[s])}</Link>
        ))}
      </nav>
      {rows.length === 0 ? <Empty>{status === 'pending' ? tr(['مفيش حاجة مستنية مراجعة.', 'Nothing is waiting for review.']) : tr(['مفيش منشورات هنا.', 'No posts here.'])}</Empty> : null}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {rows.map((p) => {
          const showPicture = p.status === 'pending' || p.status === 'approved' || p.fileStored;
          return (
            <section key={p.id} className="card space-y-4 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill tone="purple">{p.imageUrl ? tr(['منشور بصورة', 'Post with picture']) : tr(['منشور كلام', 'Text post'])}</StatusPill>
                <Link href={`/users/${p.user_id}`} className="font-bold text-violet-300">{p.authorName}</Link>
                <time dateTime={p.created_at} className="text-xs text-muted">{when(p.created_at, isAr)}</time>
              </div>
              {showPicture && p.imageUrl ? <a href={p.imageUrl} target="_blank" rel="noreferrer"><img loading="lazy" decoding="async" src={p.imageUrl} alt={p.body || tr(['صورة المنشور', 'Post picture'])} className="max-h-96 w-full rounded-xl bg-black object-contain" /></a> : null}
              {p.body ? <p dir="auto" className="whitespace-pre-wrap break-words text-sm text-ink">{p.body}</p> : null}
              {p.review_note ? <p dir="auto" className="text-sm text-muted">{tr(['السبب: ', 'Reason: '])}{p.review_note}</p> : null}
              {p.status === 'pending' || p.status === 'approved' ? (
                <form action={reviewPostAction} className="space-y-3">
                  <input type="hidden" name="id" value={p.id} />
                  <label className={LABEL}>{tr(['السبب (لو هترفض أو تشيل، وبيوصل لصاحبه)', 'Reason (to reject or take down; the author sees it)'])}
                    <input name="note" maxLength={200} className={`mt-1 ${INPUT}`} />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {p.status === 'pending' ? (
                      <>
                        <button type="submit" name="decision" value="approved" className="btn-gold text-xs">{tr(['انشر', 'Publish'])}</button>
                        <button type="submit" name="decision" value="rejected" className="btn-esports text-xs">{tr(['ارفض', 'Reject'])}</button>
                      </>
                    ) : <button type="submit" name="decision" value="removed" className="btn-esports text-xs">{tr(['شيل المنشور', 'Take down'])}</button>}
                  </div>
                </form>
              ) : p.fileStored ? (
                <form action={deletePictureAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" className="btn-esports text-xs">{tr(['امسح ملف الصورة', 'Delete the picture file'])}</button>
                </form>
              ) : null}
              <form action={setRoleAction} className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
                <input type="hidden" name="id" value={p.user_id} />
                <input type="hidden" name="status" value={status} />
                <label className={LABEL}>{tr(['شارة صاحب المنشور', "Author's badge"])}
                  <select name="role" defaultValue={p.role} className={`mt-1 ${INPUT}`}>
                    {COMMUNITY_ROLES.map((r) => <option key={r} value={r}>{COMMUNITY_ROLE_LABELS[r][isAr ? 'ar' : 'en']}</option>)}
                  </select>
                </label>
                <button type="submit" className="btn-esports mb-1 text-xs">{tr(['غيّر', 'Change'])}</button>
              </form>
            </section>
          );
        })}
      </div>
      <Pager info={pageInfo(total, loaded.data.page, POSTS_PAGE)} isAr={isAr} noun={['منشور', 'posts']} hrefFor={(p) => withPage('/community', { section: 'posts', status }, p)} />
    </div>
  );
}

function Field({ label, name, ltr, wide, ...input }: { label: string; name: string; ltr?: boolean; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`${LABEL} ${wide ? 'md:col-span-2' : ''}`}>{label}
      <input name={name} {...input} className={`mt-1 ${ltr ? 'ltr-term ' : ''}${INPUT}`} />
    </label>
  );
}

function StreamForm({ tr, s }: { tr: Tr; s?: StoredStream }) {
  return (
    <form action={saveStreamAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
      {s ? <input type="hidden" name="id" value={s.id} /> : null}
      <Field label={tr(['اسم صانع المحتوى', 'Creator name'])} name="name" required maxLength={40} defaultValue={s?.creator_name} />
      <Field label={tr(['لينك اللايف', 'Stream link'])} name="url" ltr wide required maxLength={500} placeholder="https://www.youtube.com/@channel/live" defaultValue={s?.stream_url} />
      <Field label={s ? tr(['لايف كام ساعة من دلوقتي؟ (فاضي = سيبه)', 'Live for how many hours from now? (empty = keep)']) : tr(['لايف كام ساعة؟', 'Live for how many hours?'])} name="hours" type="number" min={0} max={24} step="0.5" required={!s} defaultValue={s ? '' : 3} />
      <Field label={tr(['لينك صورته (اختياري)', 'Picture link (optional)'])} name="avatar" ltr wide maxLength={500} placeholder="https://" defaultValue={s?.avatar_url ?? ''} />
      <Field label={tr(['عنوان اللايف (اختياري)', 'Stream title (optional)'])} name="title" maxLength={120} defaultValue={s?.title ?? ''} />
      <Field label={tr(['المشاهدين دلوقتي (بيختفي بعد نص ساعة)', 'Viewers now (hidden after 30 min)'])} name="viewers" type="number" min={0} />
      <Field label={tr(['الترتيب', 'Order'])} name="sort_order" type="number" min={0} max={10000} required defaultValue={s?.sort_order ?? 100} />
      <div className="flex items-end justify-end md:col-span-3"><button type="submit" className="btn-gold text-xs">{tr(['حفظ', 'Save'])}</button></div>
    </form>
  );
}

async function Streams({ db, tr, isAr, page, edit, open }: { db: SupabaseClient; tr: Tr; isAr: boolean; page: number; edit: string | null; open: boolean }) {
  const loaded = await loadStreams(db);
  if (!loaded.ok) return <LoadError tr={tr} />;
  const now = new Date().toISOString();
  const paged = pageWith(loaded.data, edit, page, 12);
  return (
    <div className="space-y-4">
      <details className="card p-6" open={open && !edit}>
        <summary className="font-display cursor-pointer text-lg font-bold text-ink">{tr(['+ لايف جديد', '+ New stream'])}</summary>
        <StreamForm tr={tr} />
      </details>
      {loaded.data.length === 0 ? <Empty>{tr(['مفيش لايفات متضافة.', 'No streams yet.'])}</Empty> : null}
      {paged.rows.map((s) => {
        const live = new Date(s.live_until).toISOString() > now;
        return (
          <section key={s.id} className={live ? 'card p-5' : 'card-plain p-5'}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-bold text-ink">{s.creator_name}</h2>
              <StatusPill tone={live ? 'gold' : 'muted'}>{live ? tr([`لايف لحد ${when(s.live_until, isAr)}`, `Live until ${when(s.live_until, isAr)}`]) : tr(['مقفول', 'Ended'])}</StatusPill>
              <a href={s.stream_url} target="_blank" rel="noreferrer" className="ltr-term text-xs font-bold text-violet-300">{PLATFORM_LABELS[s.platform]} ↗</a>
              {live ? (
                <form action={endStreamAction}><input type="hidden" name="id" value={s.id} /><button type="submit" className="btn-esports text-xs">{tr(['اقفل اللايف', 'End stream'])}</button></form>
              ) : null}
            </div>
            <details className="mt-3" open={edit === s.id}>
              <summary className="cursor-pointer text-xs font-bold text-violet-300">{live ? tr(['تعديل', 'Edit']) : tr(['شغّله تاني', 'Go live again'])}</summary>
              <StreamForm tr={tr} s={s} />
            </details>
          </section>
        );
      })}
      <Pager info={paged} isAr={isAr} noun={['لايف', 'streams']} hrefFor={(p) => withPage('/community', { section: 'streams' }, p)} />
    </div>
  );
}

function GuideForm({ tr, g, patch }: { tr: Tr; g?: StoredGuide; patch: string | null }) {
  return (
    <form action={saveGuideAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
      {g ? <input type="hidden" name="id" value={g.id} /> : null}
      <Field label={tr(['لينك الفيديو', 'Video link'])} name="video" ltr wide required placeholder="https://youtu.be/..." defaultValue={g ? youtubeWatchUrl(g.video_id) : ''} />
      <Field label={tr(['عنوان الفيديو', 'Video title'])} name="title" wide required maxLength={140} defaultValue={g?.title} />
      <Field label={tr(['اسم القناة', 'Channel name'])} name="channel" required maxLength={60} defaultValue={g?.channel_name} />
      <Field label={tr(['البطل (فاضي = شرح عام)', 'Hero (empty = general)'])} name="hero" ltr list="hero-slugs" autoComplete="off" defaultValue={g?.hero_id ?? ''} />
      <Field label={tr([`الباتش (الحالي ${patch ?? '؟'})`, `Patch (current ${patch ?? '?'})`])} name="patch" ltr placeholder={patch ?? '2.2.38'} defaultValue={g?.patch ?? ''} />
      <Field label={tr(['مدة الفيديو', 'Length'])} name="duration" ltr placeholder="12:45" defaultValue={g?.duration_seconds ? formatDuration(g.duration_seconds) : ''} />
      <Field label={tr(['الترتيب', 'Order'])} name="sort_order" type="number" min={0} max={10000} required defaultValue={g?.sort_order ?? 100} />
      <div className="flex items-end justify-end md:col-span-3"><button type="submit" className="btn-gold text-xs">{tr(['حفظ', 'Save'])}</button></div>
    </form>
  );
}

async function Guides({ db, tr, isAr, page, edit, open }: { db: SupabaseClient; tr: Tr; isAr: boolean; page: number; edit: string | null; open: boolean }) {
  const [loaded, heroes, patch] = await Promise.all([loadGuides(db), loadHeroOptions(db), latestPatch(db)]);
  if (!loaded.ok) return <LoadError tr={tr} />;
  const paged = pageWith(loaded.data, edit, page, 12);
  return (
    <div className="space-y-4">
      <datalist id="hero-slugs">{heroes.map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}</datalist>
      <details className="card p-6" open={open && !edit}>
        <summary className="font-display cursor-pointer text-lg font-bold text-ink">{tr(['+ شرح جديد', '+ New guide'])}</summary>
        <GuideForm tr={tr} patch={patch} />
      </details>
      {loaded.data.length === 0 ? <Empty>{tr(['مفيش شروحات متضافة. ضيف أول فيديو من فوق.', 'No guides yet. Add the first video above.'])}</Empty> : null}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {paged.rows.map((g) => (
          <section key={g.id} className={g.is_active ? 'card p-5' : 'card-plain p-5'}>
            <div className="flex gap-4">
              <a href={youtubeWatchUrl(g.video_id)} target="_blank" rel="noreferrer" className="shrink-0">
                <img loading="lazy" decoding="async" src={youtubeThumbUrl(g.video_id)} alt="" className="h-20 w-32 rounded-lg object-cover" />
              </a>
              <div className="min-w-0 flex-1">
                <h2 dir="auto" className="text-sm font-bold text-ink">{g.title}</h2>
                <p className="text-xs text-muted">{g.channel_name}</p>
                <p className="ltr-term text-xs text-faint">{[g.hero_id ?? '—', g.patch, g.duration_seconds ? formatDuration(g.duration_seconds) : null].filter(Boolean).join(' • ')}</p>
              </div>
            </div>
            <form action={toggleGuideAction} className="mt-3">
              <input type="hidden" name="id" value={g.id} />
              <input type="hidden" name="next_active" value={String(!g.is_active)} />
              <button type="submit" className="btn-esports text-xs">{g.is_active ? tr(['إخفاء', 'Hide']) : tr(['إظهار', 'Show'])}</button>
            </form>
            <details className="mt-3" open={edit === g.id}>
              <summary className="cursor-pointer text-xs font-bold text-violet-300">{tr(['تعديل', 'Edit'])}</summary>
              <GuideForm tr={tr} g={g} patch={patch} />
            </details>
          </section>
        ))}
      </div>
      <Pager info={paged} isAr={isAr} noun={['شرح', 'guides']} hrefFor={(p) => withPage('/community', { section: 'guides' }, p)} />
    </div>
  );
}
