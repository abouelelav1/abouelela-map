/**
 * Validate packages/shared/seed/mlbb-seed.json against the shared Zod schema,
 * referential integrity rules, duplicate guards, and bilingual AR/EN completeness.
 *
 *   npx tsx scripts/validate-seed.ts
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { gameDatasetSchema, type GameDataset } from '../packages/shared/src/index';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SEED_FILE = join(ROOT, 'packages/shared/seed/mlbb-seed.json');

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    dataVersion: number;
    schemaVersion: number;
    gameVersions: number;
    heroes: number;
    editorialHeroes: number;
    referenceHeroes: number;
    heroSkills: number;
    heroCounters: number;
    items: number;
    itemComponents: number;
    emblems: number;
    battleSpells: number;
    builds: number;
    laneGuides: number;
  };
}

function checkUnique(items: { id: string }[], label: string, errors: string[]): Set<string> {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) errors.push(`Duplicate ${label} id: "${item.id}"`);
    seen.add(item.id);
  }
  return seen;
}

function checkBilingual(
  val: { en: string; ar: string } | null | undefined,
  path: string,
  errors: string[],
) {
  if (!val) return;
  if (!val.en.trim()) errors.push(`Empty EN text at ${path}`);
  if (!val.ar.trim()) errors.push(`Empty AR text at ${path}`);
}

export function validateSeedDataset(raw: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const parsed = gameDatasetSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`Schema [${issue.path.join('.')}]: ${issue.message}`);
    }
    return {
      ok: false,
      errors,
      warnings,
      stats: {
        dataVersion: 0,
        schemaVersion: 0,
        gameVersions: 0,
        heroes: 0,
        editorialHeroes: 0,
        referenceHeroes: 0,
        heroSkills: 0,
        heroCounters: 0,
        items: 0,
        itemComponents: 0,
        emblems: 0,
        battleSpells: 0,
        builds: 0,
        laneGuides: 0,
      },
    };
  }

  const data: GameDataset = parsed.data;

  // 1. Unique IDs
  const versionIds = checkUnique(data.gameVersions, 'gameVersion', errors);
  const heroIds = checkUnique(data.heroes, 'hero', errors);
  const skillIds = checkUnique(data.heroSkills, 'heroSkill', errors);
  const itemIds = checkUnique(data.items, 'item', errors);
  const emblemIds = checkUnique(data.emblems, 'emblem', errors);
  const spellIds = checkUnique(data.battleSpells, 'battleSpell', errors);
  checkUnique(data.builds, 'build', errors);

  const emblemTalentIds = new Map<string, Set<string>>();
  for (const emblem of data.emblems) {
    const tIds = new Set<string>();
    for (const t of emblem.talents) {
      if (tIds.has(t.id)) errors.push(`Duplicate talent id "${t.id}" in emblem "${emblem.id}"`);
      tIds.add(t.id);
      checkBilingual(t.name, `emblems.${emblem.id}.talents.${t.id}.name`, errors);
      checkBilingual(t.description, `emblems.${emblem.id}.talents.${t.id}.description`, errors);
    }
    emblemTalentIds.set(emblem.id, tIds);
  }

  // 2. Meta & GameVersions
  checkBilingual(data.meta.disclaimer, 'meta.disclaimer', errors);
  if (!versionIds.has(data.meta.gameVersionId)) {
    errors.push(`meta.gameVersionId "${data.meta.gameVersionId}" not found in gameVersions`);
  }
  const currentVersions = data.gameVersions.filter((v) => v.isCurrent);
  if (currentVersions.length !== 1) {
    errors.push(`Expected exactly 1 current gameVersion, found ${currentVersions.length}`);
  }

  // 3. Heroes
  for (const hero of data.heroes) {
    checkBilingual(hero.name, `heroes.${hero.id}.name`, errors);
    checkBilingual(hero.title, `heroes.${hero.id}.title`, errors);
    checkBilingual(hero.overview, `heroes.${hero.id}.overview`, errors);
    if (hero.phaseTips) {
      checkBilingual(hero.phaseTips.early, `heroes.${hero.id}.phaseTips.early`, errors);
      checkBilingual(hero.phaseTips.mid, `heroes.${hero.id}.phaseTips.mid`, errors);
      checkBilingual(hero.phaseTips.late, `heroes.${hero.id}.phaseTips.late`, errors);
    }
    for (const [idx, sp] of hero.specialties.entries()) {
      checkBilingual(sp, `heroes.${hero.id}.specialties[${idx}]`, errors);
    }
    if (!versionIds.has(hero.gameVersionId)) {
      errors.push(`heroes.${hero.id}: unknown gameVersionId "${hero.gameVersionId}"`);
    }
    for (const eid of hero.recommendedEmblemIds) {
      if (!emblemIds.has(eid)) errors.push(`heroes.${hero.id}: unknown recommendedEmblemId "${eid}"`);
    }
    for (const sid of hero.recommendedSpellIds) {
      if (!spellIds.has(sid)) errors.push(`heroes.${hero.id}: unknown recommendedSpellId "${sid}"`);
    }
  }

  // 4. Hero Skills
  const heroSlotPairs = new Set<string>();
  const skillsPerHero = new Map<string, number>();
  for (const skill of data.heroSkills) {
    if (!heroIds.has(skill.heroId)) {
      errors.push(`heroSkills.${skill.id}: unknown heroId "${skill.heroId}"`);
    }
    const pair = `${skill.heroId}:${skill.slot}`;
    if (heroSlotPairs.has(pair)) {
      errors.push(`Duplicate skill slot "${skill.slot}" for hero "${skill.heroId}"`);
    }
    heroSlotPairs.add(pair);
    skillsPerHero.set(skill.heroId, (skillsPerHero.get(skill.heroId) ?? 0) + 1);
    checkBilingual(skill.name, `heroSkills.${skill.id}.name`, errors);
    checkBilingual(skill.description, `heroSkills.${skill.id}.description`, errors);
  }
  for (const hero of data.heroes) {
    if ((skillsPerHero.get(hero.id) ?? 0) === 0) {
      warnings.push(`heroes.${hero.id} has 0 skills`);
    }
  }

  // 5. Hero Counters
  const counterPairs = new Set<string>();
  for (const c of data.heroCounters) {
    if (c.heroId === c.counterHeroId) {
      errors.push(`heroCounters: self-counter on "${c.heroId}"`);
    }
    if (!heroIds.has(c.heroId)) errors.push(`heroCounters: unknown heroId "${c.heroId}"`);
    if (!heroIds.has(c.counterHeroId)) errors.push(`heroCounters: unknown counterHeroId "${c.counterHeroId}"`);
    const pair = `${c.heroId}>${c.counterHeroId}`;
    if (counterPairs.has(pair)) errors.push(`Duplicate heroCounter pair "${pair}"`);
    counterPairs.add(pair);
    if (!versionIds.has(c.gameVersionId)) {
      errors.push(`heroCounters[${pair}]: unknown gameVersionId "${c.gameVersionId}"`);
    }
    for (const sid of c.keySkillIds) {
      if (!skillIds.has(sid)) errors.push(`heroCounters[${pair}]: unknown keySkillId "${sid}"`);
    }
    for (const iid of c.recommendedItemIds) {
      if (!itemIds.has(iid)) errors.push(`heroCounters[${pair}]: unknown recommendedItemId "${iid}"`);
    }
    checkBilingual(c.reason, `heroCounters[${pair}].reason`, errors);
    checkBilingual(c.mistakesToAvoid, `heroCounters[${pair}].mistakesToAvoid`, errors);
  }

  // 6. Items & Item Components
  for (const item of data.items) {
    checkBilingual(item.name, `items.${item.id}.name`, errors);
    if (item.passive) {
      checkBilingual(item.passive.name, `items.${item.id}.passive.name`, errors);
      checkBilingual(item.passive.description, `items.${item.id}.passive.description`, errors);
    }
    checkBilingual(item.whenToBuy, `items.${item.id}.whenToBuy`, errors);
    checkBilingual(item.whenNotToBuy, `items.${item.id}.whenNotToBuy`, errors);
    if (!versionIds.has(item.gameVersionId)) {
      errors.push(`items.${item.id}: unknown gameVersionId "${item.gameVersionId}"`);
    }
    for (const altId of item.alternativeItemIds) {
      if (!itemIds.has(altId)) errors.push(`items.${item.id}: unknown alternativeItemId "${altId}"`);
    }
  }
  for (const comp of data.itemComponents) {
    if (!itemIds.has(comp.itemId)) errors.push(`itemComponents: unknown itemId "${comp.itemId}"`);
    if (!itemIds.has(comp.componentItemId)) {
      errors.push(`itemComponents: unknown componentItemId "${comp.componentItemId}"`);
    }
    if (comp.itemId === comp.componentItemId) {
      errors.push(`itemComponents: self-reference on "${comp.itemId}"`);
    }
  }

  // 7. Battle Spells
  for (const spell of data.battleSpells) {
    checkBilingual(spell.name, `battleSpells.${spell.id}.name`, errors);
    checkBilingual(spell.description, `battleSpells.${spell.id}.description`, errors);
    checkBilingual(spell.tips, `battleSpells.${spell.id}.tips`, errors);
    if (!versionIds.has(spell.gameVersionId)) {
      errors.push(`battleSpells.${spell.id}: unknown gameVersionId "${spell.gameVersionId}"`);
    }
  }

  // 8. Builds
  for (const b of data.builds) {
    if (!heroIds.has(b.heroId)) errors.push(`builds.${b.id}: unknown heroId "${b.heroId}"`);
    if (b.emblemId && !emblemIds.has(b.emblemId)) {
      errors.push(`builds.${b.id}: unknown emblemId "${b.emblemId}"`);
    }
    if (b.emblemId) {
      const validTalents = emblemTalentIds.get(b.emblemId);
      const allTalents = new Set([...emblemTalentIds.values()].flatMap((s) => [...s]));
      for (const tid of b.emblemTalentIds) {
        if (!validTalents?.has(tid) && !allTalents.has(tid)) {
          errors.push(`builds.${b.id}: unknown emblemTalentId "${tid}"`);
        }
      }
    }
    if (b.battleSpellId && !spellIds.has(b.battleSpellId)) {
      errors.push(`builds.${b.id}: unknown battleSpellId "${b.battleSpellId}"`);
    }
    for (const iid of b.itemIds) {
      if (!itemIds.has(iid)) errors.push(`builds.${b.id}: unknown itemId "${iid}"`);
    }
    for (const iid of b.spareItemIds) {
      if (!itemIds.has(iid)) errors.push(`builds.${b.id}: unknown spareItemId "${iid}"`);
    }
    if (!versionIds.has(b.gameVersionId)) {
      errors.push(`builds.${b.id}: unknown gameVersionId "${b.gameVersionId}"`);
    }
    checkBilingual(b.title, `builds.${b.id}.title`, errors);
    checkBilingual(b.notes, `builds.${b.id}.notes`, errors);
  }

  // 9. Lane Guides
  const seenLanes = new Set<string>();
  for (const lg of data.laneGuides) {
    if (seenLanes.has(lg.lane)) errors.push(`Duplicate laneGuide for lane "${lg.lane}"`);
    seenLanes.add(lg.lane);
    for (const sid of lg.recommendedSpellIds) {
      if (!spellIds.has(sid)) errors.push(`laneGuides.${lg.lane}: unknown recommendedSpellId "${sid}"`);
    }
    for (const eid of lg.recommendedEmblemIds) {
      if (!emblemIds.has(eid)) errors.push(`laneGuides.${lg.lane}: unknown recommendedEmblemId "${eid}"`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      dataVersion: data.meta.dataVersion,
      schemaVersion: data.meta.schemaVersion,
      gameVersions: data.gameVersions.length,
      heroes: data.heroes.length,
      editorialHeroes: data.heroes.filter((h) => h.dataSource === 'editorial').length,
      referenceHeroes: data.heroes.filter((h) => h.dataSource === 'reference').length,
      heroSkills: data.heroSkills.length,
      heroCounters: data.heroCounters.length,
      items: data.items.length,
      itemComponents: data.itemComponents.length,
      emblems: data.emblems.length,
      battleSpells: data.battleSpells.length,
      builds: data.builds.length,
      laneGuides: data.laneGuides.length,
    },
  };
}

function main() {
  const file = process.argv[2] ? resolve(process.argv[2]) : SEED_FILE;
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const result = validateSeedDataset(raw);

  if (result.warnings.length) {
    for (const w of result.warnings) console.warn(`[validate-seed] WARN: ${w}`);
  }
  if (!result.ok) {
    console.error(`[validate-seed] FAILED with ${result.errors.length} error(s):`);
    for (const e of result.errors.slice(0, 50)) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(
    `[validate-seed] OK (v${result.stats.dataVersion}, schema ${result.stats.schemaVersion}): ` +
      `${result.stats.heroes} heroes (${result.stats.editorialHeroes} editorial + ${result.stats.referenceHeroes} reference), ` +
      `${result.stats.heroSkills} skills, ${result.stats.heroCounters} counters, ` +
      `${result.stats.items} items, ${result.stats.emblems} emblems, ` +
      `${result.stats.battleSpells} spells, ${result.stats.builds} builds, ` +
      `${result.stats.laneGuides} lane guides`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
