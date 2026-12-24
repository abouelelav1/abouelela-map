/**
 * Loads our hero guides (packages/shared/seed/guides/*.txt) into the seed: `npm run hero-guides`.
 * One hero per line, twelve fields separated by "|":
 *   id | combo slots | overview en | ar | early en | ar | mid en | ar | late en | ar | combo en | ar
 * The heroes with a full editorial guide are never touched.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../packages/shared/seed/', import.meta.url);
const seedFile = new URL('mlbb-seed.json', root);
const seed = JSON.parse(readFileSync(seedFile, 'utf8'));
const errors: string[] = [];
const seen = new Set<string>();
const slots = new Map<string, Set<string>>();
for (const s of seed.heroSkills) slots.set(s.heroId, (slots.get(s.heroId) ?? new Set()).add(s.slot));

for (const file of readdirSync(new URL('guides/', root)).filter((f) => f.endsWith('.txt')).sort()) {
  for (const line of readFileSync(new URL(`guides/${file}`, root), 'utf8').split('\n').filter(Boolean)) {
    const f = line.split('|').map((x) => x.trim());
    const id = f[0]!;
    const hero = seed.heroes.find((h: { id: string }) => h.id === id);
    const text = f.slice(2);
    const sequence = (f[1] ?? '').split(',');
    if (f.length !== 12) errors.push(`${file}: ${id} has ${f.length} fields`);
    else if (!hero) errors.push(`${file}: unknown hero ${id}`);
    else if (hero.dataSource === 'editorial') errors.push(`${file}: ${id} already has a full guide`);
    else if (seen.has(id)) errors.push(`${file}: ${id} appears twice`);
    else if (sequence.length < 2 || sequence.some((s) => !slots.get(id)?.has(s))) errors.push(`${file}: ${id} combo uses a missing slot (${f[1]})`);
    else if (text.some((t, i) => !t || /[\u0600-\u06ff]/.test(t) !== (i % 2 === 1))) errors.push(`${file}: ${id} has English and Arabic mixed up`);
    else {
      const two = (i: number) => ({ en: text[i]!, ar: text[i + 1]! });
      hero.overview = two(0);
      hero.phaseTips = { early: two(2), mid: two(4), late: two(6) };
      hero.combos = [{ sequence, description: two(8) }];
      seen.add(id);
    }
  }
}
for (const h of seed.heroes) if (!h.overview || !h.phaseTips) errors.push(`${h.id} has no guide`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
writeFileSync(seedFile, `${JSON.stringify(seed, null, 2)}\n`);
console.log(`[hero-guides] ${seen.size} guides loaded`);
