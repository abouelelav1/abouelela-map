/**
 * MOBA PRO — Supabase Edge Function: `match-analysis` (migration 061)
 *
 * The database calls it once a minute for one unfinished game. Each call does one short step: ask Gemini,
 * or look whether the answer is ready. The caller proves itself with the row's own secret, so this is
 * deployed without JWT verification; without a waiting row it does nothing and spends nothing.
 *
 * Secrets: GEMINI_API_KEY (needed), GEMINI_MODEL (optional, comma separated).
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { answerText, applyCheck, parseDraft, parsePlay, reasonOf, requestBody, type Hero, type MatchRow, type Stage } from './analysis.ts';

const API = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Busy or out of quota: asked again each minute, this many times. */
const MAX_TRIES = 45;
/** An answer that takes longer than this is asked for again, from the next model. */
const PATIENCE_MS = 20 * 60 * 1000;
const reply = (status: number, result: string) => new Response(JSON.stringify({ result }), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, 'method_not_allowed');
  const body = (await req.json().catch(() => null)) as { id?: unknown; token?: unknown } | null;
  if (!body || !UUID.test(String(body.id)) || !UUID.test(String(body.token))) return reply(400, 'malformed');
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const found = await db
    .from('match_analyses')
    .select('id,video_id,title,draft_start,game_start,game_end,status,token,interaction_id,draft,play,tokens,tries,updated_at')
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
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    await save({ status: 'failed', error: 'no_key' });
    return reply(200, 'no_key');
  }
  // A model that is busy or out of quota gives way to the next one.
  const models = (Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash,gemini-4-hydrogen,gemini-3.6-flash').split(',').map((m) => m.trim()).filter(Boolean);
  const model = models[row.tries % models.length]!;
  const call = async (path: string, init?: RequestInit) => {
    const res = await fetch(`${API}${path}`, { ...init, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey } });
    return { ok: res.ok, status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
  };
  // Without the second look the reading can still be reviewed.
  const end = (reason: string) => (row.status === 'check' ? { status: 'review', interaction_id: null, error: `check_failed ${reason}` } : { status: 'failed', error: reason });
  const stumble = async (status: number, reason: string) => {
    const again = (status === 429 || status >= 500) && row.tries < MAX_TRIES;
    await save(again ? { tries: row.tries + 1, error: reason } : end(reason));
    return reply(200, again ? 'later' : 'failed');
  };

  const stage: Stage = row.status === 'play' || row.status === 'check' ? row.status : 'draft';
  const heroRows = await db.from('official_heroes').select('slug,name,skills').limit(500);
  const heroes = ((heroRows.data ?? []) as Hero[]).filter((h) => h.slug && h.name);
  // Without the names no answer can be checked, so nothing is asked.
  if (heroRows.error || !heroes.length) return reply(500, 'no_hero_names');

  if (!row.interaction_id) {
    const asked = await call('', { method: 'POST', body: JSON.stringify(requestBody(stage, row, heroes, model)) });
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
    // A run that failed on a busy moment is asked again from the start of its step.
    const again = row.tries < 3 || /quota|rate|overload|unavailable|exhausted|demand|try again/i.test(reason);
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
