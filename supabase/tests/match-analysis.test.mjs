import { findGames, lengthOf, nextTimes, readScan, scanBody } from '../functions/match-analysis/scan.ts';
import { answerText, applyCheck, askedSeconds, modelFor, skillNotes, clock, parseDraft, parsePlay, reasonOf, requestBody } from '../functions/match-analysis/analysis.ts';

let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} match: ${name}`);
  if (!ok) failed += 1;
};
const names = ['Tigreal', 'Chou', "Chang'e", 'Yi Sun-shin', 'Layla', 'Ling', 'Kagura', 'Estes', 'Miya', 'Saber', 'Franco', 'Balmond'];
const heroes = names.map((name) => ({ name, slug: name.toLowerCase().replace(/'/g, '').replace(/ /g, '-') }));
const row = { id: 'x', video_id: 'abcdefghijk', title: 'Final', draft_start: 60, game_start: 480, game_end: 1900, status: 'queued', token: 't', interaction_id: null, draft: null, tokens: 0, tries: 0 };
const pick = (hero) => ({ hero, player: 'P', lane: 'mid' });
const answer = (blue, red) => JSON.stringify({ blue: { team: 'A', bans: ['Miya'], picks: blue.map(pick) }, red: { team: 'B', bans: ['Saber'], picks: red.map(pick) }, unsure: [] });

const body = requestBody('draft', row, heroes, 'm');
check('the draft is a short clip in detail', body.input[0].processing.start_offset === '60s' && body.input[0].processing.end_offset === '480s' && body.input[0].resolution === 'high');
const play = requestBody('play', { ...row, draft: parseDraft(answer(['Chou'], ['Ling']), heroes) }, heroes, 'm');
check('the game starts where the draft ended, and knows the draft', play.input[0].processing.start_offset === '480s' && play.input[1].text.includes('Chou (mid)'));
check('names are matched whatever their marks', parseDraft(answer(['change', 'yi sun shin'], []), heroes).blue.picks.map((p) => p.slug).join() === 'change,yi-sun-shin');
const good = parseDraft(answer(names.slice(0, 5), names.slice(5, 8).concat('Franco', 'Balmond')), heroes);
check('a full draft has no problems', good.problems.length === 0);
const bad = parseDraft(answer(['Chou', 'Chou', 'Nobody'], ['Ling']), heroes);
check('a hero twice, a missing pick and a strange name are caught', ['hero_twice', 'picks_missing', 'unknown_hero'].every((p) => bad.problems.includes(p)) && bad.blue.picks[2].slug === null);
check('times are read', clock('12:34') === 754 && clock('99') === -1 && clock(null) === -1);
const p = parsePlay(JSON.stringify({ winner: 'purple', blue_kills: -4, red_kills: 12, moments: [{ at: '03:10', kind: 'x', what: 'a', why: 'b', lesson: 'c' }, { at: '1:00' }], lessons: ['l', 5], unsure: null }));
check('odd values become unknown', p.winner === 'unknown' && p.kills.blue === null && p.kills.red === 12 && p.moments.length === 1 && p.moments[0].kind === 'fight' && p.lessons.length === 1);
check('only the answer is read', answerText({ steps: [{ type: 'thought', content: [{ type: 'text', text: 'no' }] }, { type: 'model_output', content: [{ type: 'text', text: '{}' }] }] }) === '{}' && answerText(null) === '');
check('a key never reaches the error', !reasonOf(400, { error: { message: 'bad key AIzaSyABCDEF_123-x' } }).includes('SyABC'));
const skilled = heroes.map((h) => (h.name === 'Ling' ? { ...h, skills: [{ name: 'Dash', description: 'Deals 30 (+4*Hero Level)%' }, { name: 'Dash', description: 'twice' }] } : h));
check('the official skill texts go with the game, once each', skillNotes(good, skilled).split('[Dash]').length === 2 && requestBody('play', { ...row, draft: good }, skilled, 'm').input[1].text.includes('+4*Hero Level') && skillNotes(null, skilled) === '');
const first = { winner: 'red', kills: { blue: 1, red: 2 }, lessons: [], unsure: [], moments: [{ at: 128, kind: 'fight', ar: 'one', why: 'w', lesson: 'l' }, { at: -1, kind: 'fight', ar: 'no clock', why: 'w', lesson: 'l' }, { at: 5, kind: 'fight', ar: 'two', why: 'w', lesson: 'l' }] };
const look = requestBody('check', { ...row, draft: good, play: first }, heroes, 'm');
check('the second look has the draft and a clip for each moment with a time', look.input.filter((x) => x.type === 'video').length === 3 && look.input[1].processing.start_offset === '588s' && look.input[2].processing.start_offset === '480s' && look.input.every((x) => x.type !== 'video' || ['low', 'medium', 'high'].includes(x.resolution)));
const beyond = requestBody('check', { ...row, draft: good, play: { ...first, moments: [{ ...first.moments[0], at: 5000 }, { ...first.moments[0], at: 1420 }] } }, heroes, 'm').input.filter((x) => x.type === 'video').slice(1).map((x) => x.processing);
check('a moment after the end of the game still gives a clip', beyond.length === 2 && beyond.every((x) => parseInt(x.end_offset, 10) > parseInt(x.start_offset, 10) && x.end_offset === '1900s'));
const nextModel = (last, tries) => modelFor(['a', 'b', 'c'], last, tries);
check('the model that worked goes on, and a stumble moves to the next', nextModel(null, 0) === 'a' && nextModel('b', 0) === 'b' && nextModel('b', 1) === 'c' && nextModel('c', 2) === 'a' && nextModel('gone', 1) === 'a');
const known = parseDraft(answer(names.slice(0, 5), names.slice(5, 8).concat('Franco', 'Balmond')), heroes);
const after = applyCheck(JSON.stringify({ blue_bans: [{ hero: 'Chou', sure: true }, { hero: 'Saber', sure: false }], red_bans: [{ hero: 'nobody', sure: true }], moments: [{ clip: 2, seen: 'partly', at: '2:20', what: 'new', why: '', lesson: 'x', confidence: 9 }, { clip: 3, seen: 'right', at: '9:00', what: 'other', confidence: 50 }] }), known, first, heroes);
check('a ban stays only when both looks read it', after.draft.blue.bans[0].slug === null && applyCheck(JSON.stringify({ blue_bans: [{ hero: 'Ling', sure: true }, { hero: 'Miya', sure: false }], red_bans: [{ hero: 'Miya', sure: true }], moments: [] }), known, first, heroes).draft.blue.bans[0].slug === 'miya' && after.draft.red.bans[0].slug === null);
const [m1, m2, m3] = after.play.moments;
check('a corrected moment keeps its first wording beside it', m1.ar === 'new' && m1.was === 'one' && m1.at === 140 && m1.why === 'w' && m1.confidence === 9);
check('moments without a clip or with a right verdict keep their words', m2.seen === undefined && m3.ar === 'two' && m3.at === 5 && m3.seen === 'right' && m3.confidence === undefined && after.play.checked);

// Splitting a broadcast: the real times of the MPL ID S18 final, looked at every five minutes.
const FINAL = [[4150, 5025], [6590, 7795], [9365, 10565], [12015, 13772], [15585, 16445], [17845, 18672], [20276, 21670]];
const LENGTH = 23000;
const seenAt = (t) => {
  const g = FINAL.find(([a, b]) => t >= a && t < b);
  return g ? { state: 'game', clock: `${String(Math.floor((t - g[0]) / 60)).padStart(2, '0')}:${String((t - g[0]) % 60).padStart(2, '0')}` } : { state: 'other', clock: '' };
};
const watchAll = (length, see = seenAt) => {
  const v = { samples: [], batch: 10, length };
  for (let guard = 0; guard < 50; guard += 1) {
    const times = nextTimes(v);
    if (!times.length) break;
    v.samples.push(...readScan(JSON.stringify({ clips: times.map((t, i) => ({ clip: i + 1, ...see(t) })) }), times));
  }
  return v.samples;
};
const looks = watchAll(LENGTH);
const split = findGames(looks, LENGTH);
check('every game of a long broadcast is found, from its first second', split.length === 7 && split.every((g, i) => g.game_start === FINAL[i][0]));
check('each part holds the end of its game and stops before the next one', split.every((g, i) => g.game_end >= FINAL[i][1] && g.game_end - FINAL[i][1] <= 300 && g.game_end <= (FINAL[i + 1]?.[0] ?? LENGTH) && g.draft_start < g.game_start && g.game_start - g.draft_start <= 480));
check('looks stay inside the video', looks.every((s) => s.t + 4 <= LENGTH) && looks.length < 80);
check('without a length the search ends some time after the last game', watchAll(null).at(-1).t < 21670 + 9100);
const replay = findGames(watchAll(LENGTH, (t) => (t === 8400 ? { state: 'game', clock: '12:00' } : seenAt(t))), LENGTH);
check('a replay between games is not a game', replay.length === 7);
const paused = findGames([{ t: 300, state: 'game', clock: 100 }, { t: 600, state: 'game', clock: 400 }, { t: 900, state: 'game', clock: 520 }], 2000);
check('a paused game stays one game', paused.length === 1 && paused[0].game_start === 200);
let refused = false;
try { readScan('{"clips":[]}', [300]); } catch { refused = true; }
check('a missing look is asked again', refused);
check('the length of a video is read from its page', lengthOf('x"lengthSeconds":"23000"y') === 23000 && lengthOf('') === null);
const shot = scanBody({ video_id: 'abcdefghijk' }, [300, 600], 'm');
check('a look costs a few seconds of video', askedSeconds(shot) === 8 && askedSeconds(play) === 1420);
const late = parsePlay(JSON.stringify({ moments: [{ at: '3:00', video: '5:00', what: 'a' }, { at: '3:00', video: '1:00', what: 'b' }] })).moments;
check('a pause moves the place in the video, nonsense does not', late[0].t === 300 && late[1].t === undefined);
process.exit(failed ? 1 : 0);
