import { answerText, clock, parseDraft, parsePlay, reasonOf, requestBody } from '../functions/match-analysis/analysis.ts';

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
process.exit(failed ? 1 : 0);
