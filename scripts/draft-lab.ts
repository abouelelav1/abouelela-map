/**
 * Draft lab: `npx tsx scripts/draft-lab.ts [matches]` (default 1000).
 *
 * Plays whole drafts between the draft brain and simpler drafters, both sides alternating, and prints
 * the average estimate. The judge is the brain's own scoring, so this shows that looking ahead helps
 * under that scoring; it does NOT measure real match wins. The second table checks the official
 * matchups against our separate counter table.
 */
import { readFileSync } from 'node:fs';

import { smartDraft } from '../apps/mobile/src/domain/draft/brain';
import { analyzeDraft, type DraftState } from '../apps/mobile/src/domain/draft/engine';
import { buildDraftMeta, parseSnapshot } from '../apps/mobile/src/domain/draft/meta';

const seed = JSON.parse(readFileSync(new URL('../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8'));
const stats = parseSnapshot();
const meta = buildDraftMeta(seed.heroes, seed.heroCounters, stats);
const matches = Number(process.argv[2] ?? 1000);

let s = 20261225;
const rand = () => {
  s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
  return s / 0x7fffffff;
};
type Drafter = (state: DraftState) => string;
const taken = (d: DraftState) => new Set(Object.values(d).flat());
const popular: Drafter = (d) => {
  const t = taken(d);
  const pool = stats.rows.filter((r) => !t.has(r.slug));
  let x = rand() * pool.reduce((a, r) => a + r.pickRate, 0);
  return (pool.find((r) => (x -= r.pickRate) <= 0) ?? pool[0]!).slug;
};
const oneOf = (list: { heroId: string }[]) => list[Math.floor(rand() * Math.min(3, list.length))]!.heroId;
const rules: Drafter = (d) => oneOf(analyzeDraft(seed.heroes, seed.heroCounters, d, 3).picks);
const brain: Drafter = (d) => oneOf(smartDraft(meta, d, 3, 200).picks);

/** Pick order 1-2-2-2-2-1. */
const ORDER = [0, 1, 1, 0, 0, 1, 1, 0, 0, 1];
const flip = (d: DraftState): DraftState => ({ allies: d.enemies, enemies: d.allies, bans: d.enemyBans, enemyBans: d.bans });
const BANS = [...stats.rows].sort((a, b) => b.banRate - a.banRate).map((r) => r.slug);

for (const [name, rival] of [['popular picks', popular], ['old rules engine', rules]] as const) {
  let sum = 0;
  let ahead = 0;
  for (let i = 0; i < matches; i++) {
    let d: DraftState = { allies: [], enemies: [], bans: [], enemyBans: [] };
    const bans = BANS.filter(() => rand() < 0.6).slice(0, 10);
    d = { ...d, bans: bans.slice(0, 5), enemyBans: bans.slice(5) };
    for (const side of ORDER) {
      if (side === i % 2) d = { ...d, allies: [...d.allies, brain(d)] };
      else d = { ...d, enemies: [...d.enemies, rival(flip(d))] };
    }
    const e = smartDraft(meta, d, 1, 1).estimate;
    sum += e;
    if (e > 50) ahead++;
  }
  console.log(`brain vs ${name}: average estimate ${(sum / matches).toFixed(1)}%, better draft in ${((ahead / matches) * 100).toFixed(1)}% of ${matches} drafts`);
}

const own = buildDraftMeta(seed.heroes, seed.heroCounters, { rows: [], syncedAt: '' });
let both = 0;
let agree = 0;
for (let a = 0; a < meta.size; a++) {
  for (let b = a + 1; b < meta.size; b++) {
    const k = a * meta.size + b;
    if (!meta.official[k] || !own.adv[k]) continue;
    both++;
    if (Math.sign(meta.adv[k]!) === Math.sign(own.adv[k]!)) agree++;
  }
}
console.log(`official matchups vs our counter table: same direction in ${agree}/${both} pairs (${((agree / Math.max(1, both)) * 100).toFixed(0)}%)`);
