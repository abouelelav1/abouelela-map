import { canonicalJson, type GameDataset } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { bootstrapGameDatabase } from '../bootstrap';
import * as repo from '../repository';
import { syncGameData, type SyncSource } from '../sync';
import { createNodeSqlDatabase } from './nodeSqlite';

const seedPath = new URL('../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url);
const loadSeed = (): GameDataset => JSON.parse(readFileSync(seedPath, 'utf8')) as GameDataset;
const SEED_VERSION = loadSeed().meta.dataVersion;
const SEED_HERO_COUNT = loadSeed().heroes.length;
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

async function seededDb() {
  const db = createNodeSqlDatabase();
  await bootstrapGameDatabase(db, loadSeed());
  return db;
}

function fakeSource(payload: unknown, overrides: Partial<{ version: number; checksum: string; schemaVersion: number }> = {}) {
  let payloadFetches = 0;
  const source: SyncSource = {
    fetchLatestVersion: async () => ({
      version: overrides.version ?? SEED_VERSION + 1,
      schemaVersion: overrides.schemaVersion ?? 2,
      gameVersionId: '1.9.62',
      checksum: overrides.checksum ?? sha256(canonicalJson(payload)),
    }),
    fetchPayload: async () => {
      payloadFetches += 1;
      return payload;
    },
    sha256Hex: async (text) => sha256(text),
  };
  return { source, payloadFetches: () => payloadFetches };
}

describe('bootstrap', () => {
  it('fills defaults for build rows stored by an older dataset schema', async () => {
    const db = await seededDb();
    const [first] = await repo.getBuildsForHero(db, 'layla');
    assert.ok(first);
    const legacy: Record<string, unknown> = { ...first };
    delete legacy.spareItemIds;
    delete legacy.skillPriority;
    await db.runAsync('UPDATE builds SET data = ? WHERE id = ?', [JSON.stringify(legacy), first.id]);
    const [reloaded] = await repo.getBuildsForHero(db, 'layla');
    assert.deepEqual(reloaded?.spareItemIds, []);
    assert.deepEqual(reloaded?.skillPriority, []);
    assert.deepEqual((await repo.getBuild(db, first.id))?.spareItemIds, []);
  });

  it('ships spare items and a skill priority for every bundled build', async () => {
    const db = await seededDb();
    for (const hero of await repo.getHeroes(db)) {
      for (const build of await repo.getBuildsForHero(db, hero.id)) {
        assert.equal(build.spareItemIds.length, 2, build.id);
        assert.equal(build.skillPriority[0], 'ultimate', build.id);
      }
    }
  });

  it('imports the bundled seed on first launch only', async () => {
    const db = createNodeSqlDatabase();
    const first = await bootstrapGameDatabase(db, loadSeed());
    assert.equal(first.seeded, true);
    const second = await bootstrapGameDatabase(db, loadSeed());
    assert.equal(second.seeded, false);
    const info = await repo.getDataInfo(db);
    assert.equal(info?.dataVersion, SEED_VERSION);
    assert.equal(info?.origin, 'bundled');
    assert.equal((await repo.getHeroes(db)).length, SEED_HERO_COUNT);
  });

  it('re-imports when an app update bundles a newer seed', async () => {
    const db = await seededDb();
    const newer = loadSeed();
    newer.meta.dataVersion = SEED_VERSION + 2;
    const result = await bootstrapGameDatabase(db, newer);
    assert.equal(result.seeded, true);
    assert.equal((await repo.getDataInfo(db))?.dataVersion, SEED_VERSION + 2);
  });
});

describe('repository', () => {
  it('filters heroes by role, lane, difficulty and query', async () => {
    const db = await seededDb();
    // Expected sets come straight from the bundled seed, so the test holds as heroes are added.
    const seed = loadSeed();
    const ids = (heroes: { id: string }[]) => heroes.map((h) => h.id).sort();

    const marksmen = ids(await repo.getHeroes(db, { roles: ['marksman'] }));
    assert.deepEqual(marksmen, ids(seed.heroes.filter((h) => h.roles.includes('marksman'))));
    assert.ok(marksmen.includes('layla') && marksmen.includes('miya'));

    const jungleHard = ids(await repo.getHeroes(db, { lanes: ['jungle'], difficulties: ['hard'] }));
    assert.deepEqual(jungleHard, ids(seed.heroes.filter((h) => h.lanes.includes('jungle') && h.difficulty === 'hard')));
    assert.ok(jungleHard.includes('ling'));

    assert.deepEqual(ids(await repo.getHeroes(db, { query: 'SAB' })), ['saber']);
  });

  it('searches Arabic names regardless of alef/yaa spelling', async () => {
    const db = await seededDb();
    const ids = async (query: string) => (await repo.getHeroes(db, { query })).map((h) => h.id).sort();
    // ليلي (yaa) finds ليلى (alef maqsura) — and ليليا, since search matches part of a name.
    assert.deepEqual(await ids('ليلي'), ['layla', 'lylia']);
    assert.deepEqual(await ids('ليلى'), ['layla', 'lylia']);
    // Hamza forms of alef are interchangeable.
    assert.deepEqual(await ids('إستيس'), ['estes']);
    assert.deepEqual(await ids('استيس'), ['estes']);
    // ڤ is not on most Arabic keyboards.
    assert.deepEqual(await ids('فيل'), ['vale']);
  });

  it('returns counters strongest first and the reverse relation', async () => {
    const db = await seededDb();
    const counters = await repo.getCountersFor(db, 'layla');
    assert.equal(counters[0]?.hero.id, 'saber');
    const scores = counters.map((c) => c.counter.effectiveness);
    assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
    const strong = await repo.getStrongAgainst(db, 'saber');
    assert.ok(strong.some((c) => c.hero.id === 'layla'));
  });

  it('looks up skills by id', async () => {
    const db = await seededDb();
    const skills = await repo.getSkillsByIds(db, ['saber-ultimate', 'franco-s1', 'missing']);
    assert.deepEqual(skills.map((s) => s.id).sort(), ['franco-s1', 'saber-ultimate']);
    assert.deepEqual(await repo.getSkillsByIds(db, []), []);
  });

  it('resolves item recipes in both directions', async () => {
    const db = await seededDb();
    const recipe = await repo.getItemRecipe(db, 'blade-of-despair');
    assert.deepEqual(recipe.components.map((c) => [c.item.id, c.quantity]), [['legion-sword', 2]]);
    const legion = await repo.getItemRecipe(db, 'legion-sword');
    assert.ok(legion.buildsInto.some((i) => i.id === 'blade-of-despair'));
    const ordered = await repo.getItemsByIds(db, ['immortality', 'windtalker']);
    assert.deepEqual(ordered.map((i) => i.id), ['immortality', 'windtalker']);
  });

  it('global search covers heroes, counters, items, emblems and spells', async () => {
    const db = await seededDb();
    const saber = await repo.searchGameData(db, 'saber');
    assert.equal(saber.heroes[0]?.id, 'saber');
    assert.equal(saber.counters[0]?.hero.id, 'saber');
    assert.ok((await repo.searchGameData(db, 'blade')).items.some((i) => i.id === 'blade-of-despair'));
    assert.ok((await repo.searchGameData(db, 'flicker')).spells.some((s) => s.id === 'flicker'));
    assert.ok((await repo.searchGameData(db, 'mage emblem')).emblems.some((e) => e.id === 'mage-emblem'));
    assert.equal((await repo.searchGameData(db, '%')).total, 0);
    assert.equal((await repo.searchGameData(db, '   ')).total, 0);
  });

  it('imports editorial lane guides in lane order', async () => {
    const db = await seededDb();
    const guides = await repo.getLaneGuides(db);
    assert.deepEqual(guides.map((g) => g.lane), ['exp', 'gold', 'mid', 'jungle', 'roam']);
    assert.ok(guides.every((g) => g.dataSource === 'editorial' && g.title.ar && g.rotation.late.en));
    assert.equal((await repo.getLaneGuide(db, 'jungle'))?.recommendedSpellIds[0], 'retribution');
  });

  it('upgrades a v1 local database to the lane-guides schema', async () => {
    const { migrate } = await import('../schema');
    const db = createNodeSqlDatabase();
    await db.execAsync('PRAGMA user_version = 1');
    await db.execAsync('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)');
    await migrate(db);
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    assert.equal(row?.user_version, 2);
    assert.deepEqual(await repo.getLaneGuides(db), []);
  });

  it('exposes the current patch and builds', async () => {
    const db = await seededDb();
    assert.equal((await repo.getCurrentGameVersion(db))?.id, '1.9.62');
    const builds = await repo.getBuildsForHero(db, 'layla');
    assert.equal(builds[0]?.itemIds.length, 6);
    const featured = await repo.getFeaturedHeroes(db, 3);
    assert.equal(featured[0]?.tier, 'S');
  });
});

describe('sync', () => {
  it('is disabled without a source', async () => {
    const db = await seededDb();
    assert.deepEqual(await syncGameData(db, null), { status: 'disabled' });
  });

  it('applies a newer verified dataset atomically', async () => {
    const db = await seededDb();
    const next = loadSeed();
    next.meta.dataVersion = SEED_VERSION + 1;
    next.heroes = next.heroes.map((h) => (h.id === 'layla' ? { ...h, tier: 'A' } : h));
    const { source } = fakeSource(next);
    const result = await syncGameData(db, source);
    assert.deepEqual(result, { status: 'updated', fromVersion: SEED_VERSION, toVersion: SEED_VERSION + 1 });
    assert.equal((await repo.getHero(db, 'layla'))?.tier, 'A');
    const info = await repo.getDataInfo(db);
    assert.equal(info?.origin, 'remote');
    // Remote data is not downgraded by the older bundled seed on next launch.
    assert.equal((await bootstrapGameDatabase(db, loadSeed())).seeded, false);
  });

  it('skips the download when already up to date', async () => {
    const db = await seededDb();
    const { source, payloadFetches } = fakeSource(loadSeed(), { version: SEED_VERSION });
    assert.equal((await syncGameData(db, source)).status, 'up-to-date');
    assert.equal(payloadFetches(), 0);
  });

  it('rejects checksum mismatches without touching local data', async () => {
    const db = await seededDb();
    const next = loadSeed();
    next.meta.dataVersion = SEED_VERSION + 1;
    const { source } = fakeSource(next, { checksum: 'deadbeef' });
    assert.equal((await syncGameData(db, source)).status, 'error');
    assert.equal((await repo.getDataInfo(db))?.dataVersion, SEED_VERSION);
  });

  it('rejects datasets with broken references', async () => {
    const db = await seededDb();
    const broken = loadSeed();
    broken.meta.dataVersion = SEED_VERSION + 1;
    broken.builds[0] = { ...broken.builds[0]!, heroId: 'not-a-hero' };
    const { source } = fakeSource(broken);
    const result = await syncGameData(db, source);
    assert.equal(result.status, 'error');
    assert.equal((await repo.getHeroes(db)).length, SEED_HERO_COUNT);
    assert.equal((await repo.getDataInfo(db))?.dataVersion, SEED_VERSION);
  });

  it('refuses dataset schemas newer than the app supports', async () => {
    const db = await seededDb();
    const { source } = fakeSource(loadSeed(), { version: SEED_VERSION + 1, schemaVersion: 9 });
    assert.deepEqual(await syncGameData(db, source), { status: 'unsupported', remoteSchemaVersion: 9 });
  });

  it('rolls back a failed import mid-transaction', async () => {
    const db = await seededDb();
    const next = loadSeed();
    next.meta.dataVersion = SEED_VERSION + 1;
    const { source } = fakeSource(next);
    const original = db.transaction;
    db.transaction = async (task) =>
      original(async (tx) => {
        await task(tx);
        throw new Error('simulated crash before commit');
      });
    assert.equal((await syncGameData(db, source)).status, 'error');
    db.transaction = original;
    assert.equal((await repo.getDataInfo(db))?.dataVersion, SEED_VERSION);
    assert.equal((await repo.getHeroes(db)).length, SEED_HERO_COUNT);
  });
});
