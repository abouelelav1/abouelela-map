/**
 * MOBA PRO — Supabase Edge Function: `match-analysis` (migrations 061, 063, 066)
 *
 * The database calls it once a minute for one unfinished game or video. Each call does one short step: ask Gemini,
 * or look whether the answer is ready. The caller proves itself with the row's own secret, so this is
 * deployed without JWT verification; without a waiting row it does nothing and spends nothing.
 *
 * Secrets: GEMINI_API_KEY (needed), GEMINI_MODEL (optional, comma separated).
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { answerText, applyCheck, askedSeconds, modelFor, parseDraft, parsePlay, reasonOf, requestBody, type Hero, type MatchRow, type Stage } from './analysis.ts';
import { findGames, lengthOf, nextTimes, readScan, scanBody, type VideoRow } from './scan.ts';

const API = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Busy: asked again each minute, this many times. */
const MAX_TRIES = 45;
/** An answer that takes longer than this is asked for again, from the next model. */
const PATIENCE_MS = 10 * 60 * 1000;
const reply = (status: number, result: string) => new Response(JSON.stringify({ result }), { status, headers: { 'Content-Type': 'application/json' } });

/** Out of quota on every model: the whole queue rests this long. */
const REST_MS = 30 * 60 * 1000;

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const apiKey = Deno.env.get('GEMINI_API_KEY');
const models = (Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash,gemini-4-hydrogen,gemini-3.6-flash').split(',').map((m) => m.trim()).filter(Boolean);
const quotaOut = (reason: string) => /\b429\b|quota|exhausted|rate limit|per day/i.test(reason);
/** After the last model said stop, a rest; before that, the next model. */
const rest = (tries: number) => ((tries + 1) % models.length === 0 ? { next_at: new Date(Date.now() + REST_MS).toISOString() } : {});

async function call(path: string, body?: Record<string, unknown>) {
  const res = await fetch(`${API}${path}`, { method: body ? 'POST' : 'GET', ...(body ? { body: JSON.stringify(body) } : {}), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey! } });
  const answer = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  // What was sent counts for the day, also when the answer turns out bad.
  if (body && res.ok) await db.from('match_ai_usage').insert({ seconds: askedSeconds(body) });
  return { ok: res.ok, status: res.status, body: answer };
}

/** One step of splitting a whole video into its games. */
async function videoStep(id: string, token: string): Promise<Response> {
  const found = await db.from('match_videos').select('id,video_id,title,length,status,interaction_id,samples,batch,model,tries,updated_at')
    .eq('id', id).eq('token', token).is('deleted_at', null).in('status', ['queued', 'scan']).maybeSingle();
  if (found.error) return reply(500, 'database');
  if (!found.data) return reply(404, 'nothing_waiting');
  const row = found.data as VideoRow;
  const save = async (change: Record<string, unknown>) => {
    const { error } = await db.from('match_videos').update({ ...change, updated_at: new Date().toISOString() }).eq('id', row.id).eq('status', row.status);
    if (error) throw new Error(`save ${error.code}`);
  };
  if (!apiKey) {
    await save({ status: 'failed', error: 'no_key' });
    return reply(200, 'no_key');
  }
  if (row.status === 'queued') {
    const watch = `https://www.youtube.com/watch?v=${row.video_id}`;
    const about = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`).catch(() => null);
    // Private, removed, or not a video: said now, before anything is spent.
    if (about && [400, 401, 403, 404].includes(about.status)) {
      await save({ status: 'failed', error: 'not_public' });
      return reply(200, 'not_public');
    }
    const title = about?.ok ? String(((await about.json().catch(() => null)) as { title?: unknown } | null)?.title ?? '').trim().slice(0, 120) : '';
    const page = await fetch(watch).then((r) => r.text()).catch(() => '');
    await save({ status: 'scan', title: title.length >= 3 ? title : null, length: lengthOf(page) });
    return reply(200, 'started');
  }
  const finish = async (samples: VideoRow['samples']) => {
    const games = findGames(samples, row.length);
    if (!games.length) {
      await save({ status: 'failed', error: 'no_games', samples, interaction_id: null });
      return reply(200, 'no_games');
    }
    await save({ samples, interaction_id: null });
    const { error } = await db.rpc('match_video_split', { p_id: row.id, p_games: games });
    return error ? reply(500, 'database') : reply(200, 'split');
  };
  const model = modelFor(models, row.model, row.tries);
  const times = nextTimes(row);
  if (!times.length) return finish(row.samples);

  // The model that stumbled: the one that was asked, or the one being asked now.
  const asking = row.interaction_id ? row.model : model;
  const stumble = async (status: number, reason: string) => {
    if (quotaOut(reason)) await save({ interaction_id: null, model: asking, tries: row.tries + 1, error: reason, ...rest(row.tries) });
    else if ((status >= 500 || row.tries < 2) && row.tries < MAX_TRIES) await save({ interaction_id: null, model: asking, tries: row.tries + 1, error: reason });
    // A look past the end of a video whose length is not known: fewer looks at a time, then the end.
    else if (row.length === null && row.samples.length && row.batch > 1) await save({ interaction_id: null, tries: 0, batch: Math.floor(row.batch / 3) || 1, error: null });
    else if (row.length === null && row.samples.length) return finish(row.samples);
    else await save({ status: 'failed', interaction_id: null, error: reason });
    return reply(200, 'stumbled');
  };
  if (!row.interaction_id) {
    const asked = await call('', scanBody(row, times, model));
    if (!asked.ok || typeof asked.body?.id !== 'string') return stumble(asked.status, reasonOf(asked.status, asked.body));
    await save({ interaction_id: asked.body.id, model });
    return reply(200, 'asked');
  }
  const got = await call(`/${encodeURIComponent(row.interaction_id)}`);
  if (!got.ok) return stumble(got.status, reasonOf(got.status, got.body));
  const status = String(got.body?.status);
  if (status === 'in_progress' && Date.now() - Date.parse(row.updated_at) < PATIENCE_MS) return reply(200, 'waiting');
  if (status !== 'completed') return stumble(400, `${status} ${reasonOf(got.status, got.body)}`);
  let samples: VideoRow['samples'];
  try {
    samples = [...row.samples, ...readScan(answerText(got.body), times)];
  } catch {
    return stumble(400, 'bad_answer');
  }
  await save({ samples, interaction_id: null, tries: 0, error: null });
  return reply(200, 'looked');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, 'method_not_allowed');
  const body = (await req.json().catch(() => null)) as { id?: unknown; token?: unknown; video?: unknown } | null;
  if (!body || !UUID.test(String(body.id)) || !UUID.test(String(body.token))) return reply(400, 'malformed');
  if (body.video === true) return videoStep(String(body.id), String(body.token));
  const found = await db
    .from('match_analyses')
    .select('id,video_id,title,draft_start,game_start,game_end,status,token,interaction_id,draft,play,tokens,model,tries,updated_at')
    .eq('id', String(body.id)).eq('token', String(body.token)).is('deleted_at', null).in('status', ['queued', 'draft', 'play', 'check'])
    .maybeSingle();
  if (found.error) return reply(500, 'database');
  if (!found.data) return reply(404, 'nothing_waiting');
  const row = found.data as MatchRow;

  const save = async (change: Record<string, unknown>) => {
    // Only from the step this call started on: a second call at the same moment changes nothing.
    const { error } = await db.from('match_analyses').update({ ...change, updated_at: new Date().toISOString() }).eq('id', row.id).eq('status', row.status);
    if (error) throw new Error(`save ${error.code}`);
  };
  if (!apiKey) {
    await save({ status: 'failed', error: 'no_key' });
    return reply(200, 'no_key');
  }
  const model = modelFor(models, row.model, row.tries);
  const asking = row.interaction_id ? row.model : model;
  // Without the second look the reading can still be reviewed.
  const end = (reason: string) => (row.status === 'check' ? { status: 'review', interaction_id: null, error: `check_failed ${reason}` } : { status: 'failed', error: reason });
  const stumble = async (status: number, reason: string) => {
    if (quotaOut(reason)) {
      await save({ model: asking, tries: row.tries + 1, error: reason, ...rest(row.tries) });
      return reply(200, 'quota');
    }
    const again = status >= 500 && row.tries < MAX_TRIES;
    await save(again ? { model: asking, tries: row.tries + 1, error: reason } : end(reason));
    return reply(200, again ? 'later' : 'failed');
  };

  const stage: Stage = row.status === 'play' || row.status === 'check' ? row.status : 'draft';
  const heroRows = await db.from('official_heroes').select('slug,name,skills').limit(500);
  const heroes = ((heroRows.data ?? []) as Hero[]).filter((h) => h.slug && h.name);
  // Without the names no answer can be checked, so nothing is asked.
  if (heroRows.error || !heroes.length) return reply(500, 'no_hero_names');

  if (!row.interaction_id) {
    const asked = await call('', requestBody(stage, row, heroes, model));
    if (!asked.ok || typeof asked.body?.id !== 'string') return stumble(asked.status, reasonOf(asked.status, asked.body));
    await save({ status: stage, interaction_id: asked.body.id, model });
    return reply(200, 'asked');
  }

  const got = await call(`/${encodeURIComponent(row.interaction_id)}`);
  if (!got.ok) return stumble(got.status, reasonOf(got.status, got.body));
  const status = String(got.body?.status);
  if (status === 'in_progress' && Date.now() - Date.parse(row.updated_at) < PATIENCE_MS) return reply(200, 'waiting');
  const reason = reasonOf(got.status, got.body);
  if (status !== 'completed') {
    if (quotaOut(reason)) {
      await save({ interaction_id: null, tries: row.tries + 1, error: `${status} ${reason}`, ...rest(row.tries) });
      return reply(200, 'quota');
    }
    // A run that failed on a busy moment is asked again from the start of its step.
    const again = row.tries < 3 || /rate|overload|unavailable|demand|try again/i.test(reason);
    await save(again && row.tries < MAX_TRIES ? { interaction_id: null, tries: row.tries + 1, error: `${status} ${reason}` } : end(`${status} ${reason}`));
    return reply(200, status);
  }
  const used = Number((got.body?.usage as { total_tokens?: unknown } | undefined)?.total_tokens) || 0;
  try {
    const answer = answerText(got.body);
    if (stage === 'draft') {
      const draft = parseDraft(answer, heroes);
      // Wrong times: stop here, before the long part is paid for.
      const seen = [...draft.blue.picks, ...draft.red.picks].some((p) => p.slug);
      await save({ ...(seen ? { status: 'play', error: null } : { status: 'failed', error: 'no_draft' }), interaction_id: null, draft, tokens: row.tokens + used, tries: 0 });
      return reply(200, seen ? 'draft_ready' : 'no_draft');
    }
    if (stage === 'play') {
      await save({ status: 'check', interaction_id: null, play: parsePlay(answer), tokens: row.tokens + used, tries: 0, error: null });
      return reply(200, 'play_ready');
    }
    await save({ status: 'review', interaction_id: null, ...applyCheck(answer, row.draft!, row.play!, heroes), tokens: row.tokens + used, tries: 0, error: null });
  } catch {
    await save(row.tries < 2 ? { interaction_id: null, tries: row.tries + 1, error: 'bad_answer' } : end('bad_answer'));
    return reply(200, 'bad_answer');
  }
  return reply(200, 'ready');
});
