// Applies the migrations to an in-memory Postgres (PGlite) with a minimal Supabase auth stub
// and asserts the RLS policies, constraints and triggers behave as intended.
// Run: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migrationsDir = fileURLToPath(new URL('../migrations/', import.meta.url));
const files = process.argv[2] ? [process.argv[2]] : readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort().map((f) => migrationsDir + f);
const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
for (const file of files) {
  try { await db.exec(readFileSync(file, 'utf8')); } catch (e) { console.error('MIGRATION ERROR in', file, e.message, 'pos', e.position, e.where ?? ''); const s = readFileSync(file, 'utf8'); if (e.position) console.error(s.slice(Math.max(0, e.position - 200), Number(e.position) + 100)); process.exit(1); }
}
// Supabase default grants
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;
  revoke insert, update, delete on public.audit_logs from anon, authenticated;`);
console.log('MIGRATION OK');

const ADMIN = '00000000-0000-0000-0000-000000000001';
const USER = '00000000-0000-0000-0000-000000000002';
await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${ADMIN}', '{"display_name":"Admin"}'), ('${USER}', '{"display_name":"Ahmed","preferred_locale":"en"}');
  insert into public.admin_roles (user_id, role) values ('${ADMIN}', 'super_admin');
  insert into public.game_versions (id, name, released_at, is_current) values ('1.9.62', '{"en":"Patch 1.9.62","ar":"باتش 1.9.62"}', '2026-11-20', true);
  insert into public.heroes (id, name, title, roles, lanes, difficulty, overview, phase_tips, game_version_id) values
   ('tigreal', '{"en":"Tigreal","ar":"تيجريال"}', '{"en":"Warrior of Dawn","ar":"محارب الفجر"}', '{tank}', '{roam}', 'easy', '{"en":"x","ar":"س"}', '{"early":{"en":"a","ar":"ا"},"mid":{"en":"b","ar":"ب"},"late":{"en":"c","ar":"ج"}}', '1.9.62'),
   ('layla', '{"en":"Layla","ar":"ليلى"}', '{"en":"Malefic Gunner","ar":"المدفعية"}', '{marksman}', '{gold}', 'easy', '{"en":"x","ar":"س"}', '{"early":{"en":"a","ar":"ا"},"mid":{"en":"b","ar":"ب"},"late":{"en":"c","ar":"ج"}}', '1.9.62');
`);

async function as(role, uid, sql) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`);
  try { return await db.query(sql); } finally { await db.exec('reset role;'); }
}
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (!cond) process.exitCode = 1; };

// The generated shop seed must load against the real schema and be re-runnable.
{
  const seedSql = readFileSync(fileURLToPath(new URL('../seed/cosmetics.sql', import.meta.url)), 'utf8');
  const bundled = JSON.parse(readFileSync(fileURLToPath(new URL('../../packages/shared/seed/cosmetics.json', import.meta.url)), 'utf8'));
  await db.exec(seedSql);
  await db.exec(seedSql);
  const { rows } = await db.query('select count(*)::int as n from public.cosmetic_items');
  check(`cosmetics seed loads idempotently (${rows[0].n} items)`, rows[0].n >= bundled.items.length);
  await db.exec(`delete from public.cosmetic_items where slug in (${bundled.items.map((i) => `'${i.slug}'`).join(',')})`);
}
const expectError = async (name, fn) => { try { await fn(); check(name + ' (expected error)', false); } catch (e) { check(name + ' -> ' + e.message.split('\n')[0], true); } };

check('profile auto-created', (await db.query(`select * from public.profiles`)).rows.length === 2);
check('anon reads heroes', (await as('anon', null, 'select id from public.heroes')).rows.length === 2);
await expectError('anon cannot insert hero', () => as('anon', null, `insert into public.heroes (id, name, title, roles, lanes, difficulty, overview, phase_tips, game_version_id) values ('x', '{"en":"a","ar":"b"}','{"en":"a","ar":"b"}','{tank}','{roam}','easy','{"en":"a","ar":"b"}','{"early":{"en":"a","ar":"ا"},"mid":{"en":"b","ar":"ب"},"late":{"en":"c","ar":"ج"}}','1.9.62')`));
await expectError('user cannot update hero', async () => { const r = await as('authenticated', USER, `update public.heroes set tier='S' where id='tigreal' returning id`); if (!r.rows.length) throw new Error('0 rows updated (RLS)'); });
const upd = await as('authenticated', ADMIN, `update public.heroes set tier='S' where id='tigreal' returning id`);
check('admin can update hero', upd.rows.length === 1);
check('audit log written with actor', (await db.query(`select actor_id from public.audit_logs where table_name='heroes' and action='update'`)).rows[0]?.actor_id === ADMIN);
check('user cannot read audit logs', (await as('authenticated', USER, 'select * from public.audit_logs')).rows.length === 0);
check('admin reads audit logs', (await as('authenticated', ADMIN, 'select * from public.audit_logs')).rows.length > 0);
await expectError('bad translation rejected', () => db.query(`update public.heroes set name='{"en":"Only EN"}' where id='layla'`));
await expectError('counter self-reference rejected', () => db.query(`insert into public.hero_counters (hero_id, counter_hero_id, effectiveness, reason, game_version_id) values ('layla','layla',80,'{"en":"a","ar":"b"}','1.9.62')`));
await db.query(`insert into public.hero_counters (hero_id, counter_hero_id, effectiveness, reason, game_version_id) values ('layla','tigreal',80,'{"en":"a","ar":"b"}','1.9.62')`);

// game accounts
const ga = await as('authenticated', USER, `insert into public.game_accounts (user_id, mlbb_user_id, server_id, is_verified) values ('${USER}', '123456789', '1234', true) returning is_verified`);
check('player cannot self-verify on insert', ga.rows[0].is_verified === false);
await expectError('player cannot self-verify on update', () => as('authenticated', USER, `update public.game_accounts set is_verified = true`));
check('admin can verify', (await as('authenticated', ADMIN, `update public.game_accounts set is_verified = true returning id`)).rows.length === 1);
check('anon cannot see game accounts', (await as('anon', null, `select * from public.game_accounts`)).rows.length === 0);

// builds
await db.exec(`insert into public.items (id, name, category, price, game_version_id) values ('blade-of-despair', '{"en":"Blade of Despair","ar":"بليد أوف ديسبير"}', 'attack', 3010, '1.9.62')`);
const b = await as('authenticated', USER, `insert into public.builds (hero_id, author_id, title, game_version_id) values ('layla', '${USER}', '{"en":"My Layla"}', '1.9.62') returning id`);
const buildId = b.rows[0].id;
await as('authenticated', USER, `insert into public.build_items (build_id, slot, item_id) values ('${buildId}', 1, 'blade-of-despair')`);
check('private build hidden from anon', (await as('anon', null, `select * from public.builds`)).rows.length === 0);
check('owner sees own build items', (await as('authenticated', USER, `select * from public.build_items`)).rows.length === 1);
await as('authenticated', USER, `insert into public.build_spare_items (build_id, slot, item_id) values ('${buildId}', 1, 'blade-of-despair')`);
check('owner sees own spare items', (await as('authenticated', USER, `select * from public.build_spare_items`)).rows.length === 1);
check('anon cannot see private spare items', (await as('anon', null, `select * from public.build_spare_items`)).rows.length === 0);
await expectError('stranger cannot add spare items', () => as('authenticated', ADMIN.replace(/1$/, '3'), `insert into public.build_spare_items (build_id, slot, item_id) values ('${buildId}', 2, 'blade-of-despair')`));
await as('authenticated', USER, `update public.builds set skill_priority = '{ultimate,s1,s2}' where id = '${buildId}'`);
await expectError('passive cannot be in skill priority', () => as('authenticated', USER, `update public.builds set skill_priority = '{passive}' where id = '${buildId}'`));
await expectError('player cannot create editorial build', () => as('authenticated', USER, `insert into public.builds (hero_id, title, data_source, game_version_id) values ('layla', '{"en":"x"}', 'editorial', '1.9.62')`));
await as('authenticated', ADMIN, `insert into public.builds (hero_id, title, data_source, is_public, game_version_id) values ('layla', '{"en":"Editorial","ar":"تحريري"}', 'editorial', true, '1.9.62')`);
check('editorial build audited', (await db.query(`select 1 from public.audit_logs where table_name='builds'`)).rows.length === 1);
check('anon sees public editorial build', (await as('anon', null, `select * from public.builds`)).rows.length === 1);

// drafts
const d = await as('authenticated', USER, `insert into public.drafts (user_id, name) values ('${USER}', 'Ranked') returning id`);
const draftId = d.rows[0].id;
check('admin cannot read other drafts', (await as('authenticated', ADMIN, 'select * from public.drafts')).rows.length === 0);
await as('authenticated', USER, `insert into public.draft_picks (draft_id, side, action, hero_id, order_index) values ('${draftId}', 'ally', 'pick', 'layla', 0)`);
await expectError('duplicate hero in draft rejected', () => as('authenticated', USER, `insert into public.draft_picks (draft_id, side, action, hero_id, order_index) values ('${draftId}', 'enemy', 'pick', 'layla', 0)`));
check('public_profiles view exposes build authors only', (await as('anon', null, 'select * from public.public_profiles')).rows.length === 0);
await expectError('second current game version rejected', () => db.query(`insert into public.game_versions (id, name, released_at, is_current) values ('1.9.70', '{"en":"a","ar":"b"}', '2026-12-01', true)`));
await expectError('user cannot grant self admin', () => as('authenticated', USER, `insert into public.admin_roles (user_id, role) values ('${USER}', 'super_admin')`));

// ---------------------------------------------------------------- partners & monetization (002)
const OTHER = '00000000-0000-0000-0000-000000000003';
await db.exec(`insert into auth.users (id) values ('${OTHER}')`);
check('wallet auto-created for new profiles', (await db.query(`select 1 from public.wallets where user_id='${OTHER}'`)).rows.length === 1);

await expectError('player cannot create a partner', () => as('authenticated', USER, `insert into public.partners (slug, name) values ('fake-store', '{"en":"Fake","ar":"مزيف"}')`));
const partner = await as('authenticated', ADMIN, `insert into public.partners (slug, name, is_verified) values ('cairo-gaming', '{"en":"Cairo Gaming","ar":"كايرو جيمنج"}', true) returning id`);
const partnerId = partner.rows[0].id;
check('partner insert audited', (await db.query(`select 1 from public.audit_logs where table_name='partners'`)).rows.length === 1);
const offer = await as('authenticated', ADMIN, `insert into public.partner_offers (partner_id, title, description, category, discount_type, discount_value)
  values ('${partnerId}', '{"en":"10% off diamonds","ar":"خصم 10% على الدايموند"}', '{"en":"x","ar":"س"}', 'diamonds', 'percent', 10) returning id`);
const offerId = offer.rows[0].id;
await as('authenticated', ADMIN, `insert into public.partner_offers (partner_id, title, description, category, discount_type, starts_at, ends_at)
  values ('${partnerId}', '{"en":"Expired","ar":"منتهي"}', '{"en":"x","ar":"س"}', 'other', 'gift', now() - interval '10 days', now() - interval '1 day')`);
await expectError('percent discount above 100 rejected', () => as('authenticated', ADMIN, `insert into public.partner_offers (partner_id, title, description, category, discount_type, discount_value)
  values ('${partnerId}', '{"en":"x","ar":"س"}', '{"en":"x","ar":"س"}', 'diamonds', 'percent', 150)`));
check('guests see only live offers', (await as('anon', null, `select id from public.partner_offers`)).rows.length === 1);
await as('authenticated', ADMIN, `update public.partners set deleted_at = now() where id = '${partnerId}'`);
check('soft-deleted partner hides partner and its offers', (await as('anon', null, `select id from public.partner_offers`)).rows.length === 0 && (await as('anon', null, `select id from public.partners`)).rows.length === 0);
await as('authenticated', ADMIN, `update public.partners set deleted_at = null where id = '${partnerId}'`);
const placement = await as('authenticated', ADMIN, `insert into public.sponsored_placements (slot, partner_id, offer_id) values ('home_banner', '${partnerId}', '${offerId}') returning id`);
check('guests see live placements', (await as('anon', null, `select id from public.sponsored_placements`)).rows.length === 1);

await expectError('direct click insert blocked', () => as('anon', null, `insert into public.offer_clicks (offer_id, partner_id, source) values ('${offerId}', '${partnerId}', 'stores_list')`));
const click = await as('anon', null, `select public.record_offer_click('${offerId}', 'home_banner', '${placement.rows[0].id}', 'device-abc-123', 'ar') as id`);
check('guest click recorded through RPC', click.rows[0].id !== null);
const dup = await as('anon', null, `select public.record_offer_click('${offerId}', 'home_banner', null, 'device-abc-123', 'ar') as id`);
check('rapid duplicate click ignored', dup.rows[0].id === null);
await as('authenticated', USER, `select public.record_offer_click('${offerId}', 'offer_detail', null, 'device-user-999', 'en')`);
check('signed-in click stamped with caller id', (await db.query(`select 1 from public.offer_clicks where user_id='${USER}'`)).rows.length === 1);
await expectError('click on expired offer rejected', async () => {
  const expired = await db.query(`select id from public.partner_offers where ends_at < now()`);
  await as('anon', null, `select public.record_offer_click('${expired.rows[0].id}', 'stores_list')`);
});
check('players cannot read click analytics', (await as('authenticated', USER, `select * from public.offer_clicks`)).rows.length === 0);
check('admins can read click analytics', (await as('authenticated', ADMIN, `select * from public.offer_clicks`)).rows.length === 2);

const border = await as('authenticated', ADMIN, `insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins, preview_config_json)
  values ('mythic-gold', 'avatar_border', 'ذهبي أسطوري', 'Mythic Gold', 'mythic', 500, '{"stops":["#FBBF24","#B45309"]}') returning id`);
const borderId = border.rows[0].id;
const border2 = await as('authenticated', ADMIN, `insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins) values ('cyber-purple', 'avatar_border', 'سايبر بنفسجي', 'Cyber Purple', 'epic', 200) returning id`);
check('cosmetics catalogue is public', (await as('anon', null, `select * from public.cosmetic_items`)).rows.length === 2);
await expectError('player cannot self-grant a cosmetic', () => as('authenticated', USER, `insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source) values ('${USER}', '${borderId}', 'avatar_border', 'grant')`));
await expectError('player cannot edit own wallet', async () => {
  const r = await as('authenticated', USER, `update public.wallets set coins_balance = 999999 where user_id = '${USER}' returning *`);
  if (r.rows.length === 0) throw new Error('update matched no rows');
});
await expectError('player cannot forge a transaction', () => as('authenticated', USER, `insert into public.wallet_transactions (user_id, kind, coins_delta, coins_balance_after, xp_balance_after) values ('${USER}', 'reward', 1000, 1000, 0)`));
await expectError('player cannot credit own wallet', () => as('authenticated', USER, `select public.credit_wallet('${USER}', 'reward', 1000)`));
await expectError('purchase without enough coins rejected', () => as('authenticated', USER, `select public.purchase_cosmetic_with_coins('${borderId}')`));
await as('authenticated', ADMIN, `select public.credit_wallet('${USER}', 'reward', 600, 50, null, 'launch reward')`);
check('admin credit updates balance', (await as('authenticated', USER, `select coins_balance, xp_balance from public.wallets`)).rows[0]?.coins_balance === 600);
await as('authenticated', USER, `select public.purchase_cosmetic_with_coins('${borderId}')`);
check('purchase debits the server price', (await as('authenticated', USER, `select coins_balance from public.wallets`)).rows[0]?.coins_balance === 100);
check('purchase writes ledger rows', (await as('authenticated', USER, `select kind from public.wallet_transactions order by id`)).rows.map((r) => r.kind).join() === 'reward,cosmetic_purchase');
await expectError('cannot buy the same cosmetic twice', () => as('authenticated', USER, `select public.purchase_cosmetic_with_coins('${borderId}')`));
await expectError('cannot equip an unowned cosmetic', () => as('authenticated', USER, `select public.equip_cosmetic('${border2.rows[0].id}')`));
await as('authenticated', USER, `select public.equip_cosmetic('${borderId}')`);
check('equipped cosmetic visible publicly without balances', (await as('anon', null, `select * from public.public_equipped_cosmetics`)).rows.length === 1 && !('coins_balance' in ((await as('anon', null, `select * from public.public_equipped_cosmetics`)).rows[0] ?? {})));
await as('authenticated', ADMIN, `select public.grant_cosmetic('${USER}', '${border2.rows[0].id}', 'reward')`);
await as('authenticated', USER, `select public.equip_cosmetic('${border2.rows[0].id}')`);
check('equipping swaps within a type', (await as('authenticated', USER, `select count(*)::int as n from public.user_cosmetics where is_equipped`)).rows[0].n === 1);
check('players cannot read other wallets', (await as('authenticated', OTHER, `select * from public.wallets where user_id = '${USER}'`)).rows.length === 0);
await expectError('store receipt replay rejected', async () => {
  await as('authenticated', ADMIN, `select public.credit_wallet('${OTHER}', 'store_credit', 100, 0, 'GPA.1234-5678')`);
  await as('authenticated', ADMIN, `select public.credit_wallet('${OTHER}', 'store_credit', 100, 0, 'GPA.1234-5678')`);
});

// ---------- 005 lane guides ----------
{
  const L = (en, ar) => JSON.stringify({ en, ar });
  const rotation = JSON.stringify({ early: { en: 'a', ar: 'ا' }, mid: { en: 'b', ar: 'ب' }, late: { en: 'c', ar: 'ج' } });
  const list = JSON.stringify([{ en: 'x', ar: 'س' }]);
  const insertGuide = (who, uid, lane, extra = '') =>
    as(who, uid, `insert into public.lane_guides (lane, title, summary, primary_roles, rotation, positioning, objectives, game_version_id${extra ? ', is_published' : ''})
      values ('${lane}', '${L('Jungle', 'الجانجل')}', '${L('s', 'ملخص')}', '{assassin}', '${rotation}', '${list}', '${list}', '1.9.62'${extra ? `, ${extra}` : ''})`);
  await expectError('players cannot write lane guides', () => insertGuide('authenticated', USER, 'jungle'));
  await insertGuide('authenticated', ADMIN, 'jungle');
  await insertGuide('authenticated', ADMIN, 'gold', 'false');
  await expectError('lane guide rotation must be localized', () =>
    as('authenticated', ADMIN, `insert into public.lane_guides (lane, title, summary, primary_roles, rotation, positioning, objectives, game_version_id)
      values ('mid', '${L('Mid', 'ميد')}', '${L('s', 'س')}', '{mage}', '{"early":{"en":"a"}}', '${list}', '${list}', '1.9.62')`));
  check('guests read only published lane guides', (await as('anon', null, `select lane from public.lane_guides`)).rows.map((r) => r.lane).join() === 'jungle');
  const audited = await db.query(`select count(*)::int as n from public.audit_logs where table_name = 'lane_guides'`);
  check('lane guide writes are audited', audited.rows[0].n >= 2);
  await as('authenticated', ADMIN, `update public.lane_guides set deleted_at = now() where lane = 'jungle'`);
  check('soft-deleted lane guide hidden from guests', (await as('anon', null, `select lane from public.lane_guides`)).rows.length === 0);
}

// ---------- 006 save_my_build / delete_my_build ----------
{
  const ids = ['sb-a1', 'sb-a2', 'sb-a3', 'sb-a4', 'sb-a5', 'sb-a6', 'sb-boots1', 'sb-boots2', 'sb-spare'];
  await db.exec(`insert into public.items (id, name, category, price, game_version_id) values ${ids
    .map((id) => `('${id}', '{"en":"${id}","ar":"${id}"}', '${id.includes('boots') ? 'movement' : 'attack'}', 100, '1.9.62')`)
    .join(', ')}`);
  const payload = (over = {}) => JSON.stringify({
    id: '22222222-2222-4222-8222-222222222222',
    heroId: 'layla', title: { en: 'Crit Layla', ar: 'Crit Layla' }, notes: null, lane: 'gold',
    emblemId: null, emblemTalentIds: [], battleSpellId: null,
    itemIds: ['sb-a1', 'sb-a2', 'sb-a3', 'sb-a4', 'sb-a5', 'sb-boots1'], spareItemIds: ['sb-spare'], skillPriority: ['ultimate', 's1'],
    gameVersionId: '1.9.62', ...over,
  }).replace(/'/g, "''");
  await expectError('guests cannot save builds', () => as('anon', null, `select public.save_my_build('${payload()}')`));
  const saved = await as('authenticated', USER, `select public.save_my_build('${payload()}') as id`);
  const savedId = saved.rows[0].id;
  const parts = await as('authenticated', USER, `select (select count(*)::int from public.build_items where build_id = '${savedId}') as items, (select count(*)::int from public.build_spare_items where build_id = '${savedId}') as spares, (select author_id from public.builds where id = '${savedId}') as author, (select data_source from public.builds where id = '${savedId}') as src`);
  check('save_my_build writes 6 items + spares atomically as a community build', parts.rows[0].items === 6 && parts.rows[0].spares === 1 && parts.rows[0].author === USER && parts.rows[0].src === 'community');
  await as('authenticated', USER, `select public.save_my_build('${payload({ itemIds: ['sb-a6', 'sb-a2', 'sb-a3', 'sb-a4', 'sb-a5', 'sb-boots1'], spareItemIds: [] })}')`);
  const updated = await as('authenticated', USER, `select item_id from public.build_items where build_id = '${savedId}' and slot = 1`);
  check('saving again updates the same build in place', updated.rows[0].item_id === 'sb-a6');
  await expectError('a build cannot have two boots', () => as('authenticated', USER, `select public.save_my_build('${payload({ id: '33333333-3333-4333-8333-333333333333', itemIds: ['sb-a1', 'sb-a2', 'sb-a3', 'sb-a4', 'sb-boots1', 'sb-boots2'] })}')`));
  await expectError('a build needs 6 different items', () => as('authenticated', USER, `select public.save_my_build('${payload({ id: '33333333-3333-4333-8333-333333333333', itemIds: ['sb-a1', 'sb-a1', 'sb-a3', 'sb-a4', 'sb-a5', 'sb-boots1'] })}')`));
  const halfWritten = await db.query(`select count(*)::int as n from public.builds where id = '33333333-3333-4333-8333-333333333333'`);
  check('rejected saves leave nothing behind', halfWritten.rows[0].n === 0);
  await expectError('players cannot overwrite another player\'s build', () => as('authenticated', OTHER, `select public.save_my_build('${payload({ title: { en: 'hijack', ar: 'hijack' } })}')`));
  check('another player cannot delete it', (await as('authenticated', OTHER, `select public.delete_my_build('${savedId}') as ok`)).rows[0].ok === false);
  check('owner deletes the build and its items', (await as('authenticated', USER, `select public.delete_my_build('${savedId}') as ok`)).rows[0].ok === true
    && (await db.query(`select count(*)::int as n from public.build_items where build_id = '${savedId}'`)).rows[0].n === 0);
}

// ---------- 007 set_my_game_account + re-verification ----------
{
  await expectError('guests cannot link an MLBB account', () => as('anon', null, `select public.set_my_game_account('555555555', '2001')`));
  await as('authenticated', OTHER, `select public.set_my_game_account('555555555', '2001', 'Player One')`);
  const acc = await as('authenticated', OTHER, `select id, is_verified, is_primary, in_game_name from public.game_accounts where user_id = '${OTHER}'`);
  check('set_my_game_account creates one unverified primary link', acc.rows.length === 1 && acc.rows[0].is_primary && !acc.rows[0].is_verified && acc.rows[0].in_game_name === 'Player One');
  await as('authenticated', ADMIN, `update public.game_accounts set is_verified = true where user_id = '${OTHER}'`);
  await as('authenticated', OTHER, `select public.set_my_game_account('666666666', '2001')`);
  const changed = await as('authenticated', OTHER, `select mlbb_user_id, is_verified from public.game_accounts where user_id = '${OTHER}'`);
  check('changing the MLBB ID updates in place and drops verification', changed.rows.length === 1 && changed.rows[0].mlbb_user_id === '666666666' && changed.rows[0].is_verified === false);
  await expectError('MLBB ID without server is rejected', () => as('authenticated', OTHER, `select public.set_my_game_account('666666666', null)`));
  await expectError('invalid MLBB ID format is rejected', () => as('authenticated', OTHER, `select public.set_my_game_account('12ab', '2001')`));
  await as('authenticated', OTHER, `select public.set_my_game_account(null, null)`);
  check('clearing removes the link', (await as('authenticated', OTHER, `select count(*)::int as n from public.game_accounts where user_id = '${OTHER}'`)).rows[0].n === 0);
  const prof = await as('authenticated', USER, `update public.profiles set display_name = 'Ahmed EG', country_code = 'SA', favorite_roles = '{mage,marksman}', favorite_hero_ids = '{layla}' where id = '${USER}' returning id`);
  check('player edits own profile fields', prof.rows.length === 1);
  check('player cannot edit another profile', (await as('authenticated', USER, `update public.profiles set display_name = 'hacked' where id = '${OTHER}' returning id`)).rows.length === 0);
  await expectError('display name length is enforced', () => as('authenticated', USER, `update public.profiles set display_name = 'x' where id = '${USER}'`));
}

// ---------- admin dashboard gate (apps/admin proxy + requireAdmin use current_admin_role) ----------
{
  const EDITOR = '00000000-0000-0000-0000-000000000004';
  await db.exec(`insert into auth.users (id) values ('${EDITOR}') on conflict do nothing;`);
  const roleOf = async (role, uid) => (await as(role, uid, `select public.current_admin_role() as r`)).rows[0]?.r ?? null;
  check('admin gate: super_admin resolves its role', (await roleOf('authenticated', ADMIN)) === 'super_admin');
  check('admin gate: a player has no role', (await roleOf('authenticated', USER)) === null);
  check('admin gate: a guest (no JWT) never gets a role', (await roleOf('anon', null)) === null);
  await expectError('admin gate: a player cannot make themself a content_editor', () => as('authenticated', USER, `insert into public.admin_roles (user_id, role) values ('${USER}', 'content_editor')`));
  await as('authenticated', ADMIN, `insert into public.admin_roles (user_id, role) values ('${EDITOR}', 'content_editor')`);
  check('admin gate: super_admin grants content_editor (audited)', (await roleOf('authenticated', EDITOR)) === 'content_editor'
    && (await db.query(`select 1 from public.audit_logs where table_name = 'admin_roles' and action = 'insert'`)).rows.length >= 1);
  check('admin gate: content_editor sees only its own role row', (await as('authenticated', EDITOR, `select user_id from public.admin_roles`)).rows.every((r) => r.user_id === EDITOR));
  check('admin gate: a player sees no role rows', (await as('authenticated', USER, `select * from public.admin_roles`)).rows.length === 0);
  check('admin gate: content_editor cannot promote itself', (await as('authenticated', EDITOR, `update public.admin_roles set role = 'super_admin' where user_id = '${EDITOR}' returning user_id`)).rows.length === 0);
  await expectError('admin gate: content_editor cannot grant roles', () => as('authenticated', EDITOR, `insert into public.admin_roles (user_id, role) values ('${USER}', 'content_editor')`));
  check('admin gate: content_editor cannot revoke the super_admin', (await as('authenticated', EDITOR, `delete from public.admin_roles where user_id = '${ADMIN}' returning user_id`)).rows.length === 0);
  check('admin gate: content_editor edits game data', (await as('authenticated', EDITOR, `update public.heroes set tier = 'A' where id = 'tigreal' returning id`)).rows.length === 1);
  check('admin gate: content_editor reads the current patch', (await as('authenticated', EDITOR, `select id from public.game_versions where is_current`)).rows.length === 1);
  await as('authenticated', ADMIN, `delete from public.admin_roles where user_id = '${EDITOR}'`);
  check('admin gate: revoked editor loses access at once', (await roleOf('authenticated', EDITOR)) === null
    && (await as('authenticated', EDITOR, `update public.heroes set tier = 'B' where id = 'tigreal' returning id`)).rows.length === 0);
}

// ---------- 008 admin hero & skill editing: localized specialties, soft delete, audit ----------
{
  const tips = `'{"early":{"en":"a","ar":"ا"},"mid":{"en":"b","ar":"ب"},"late":{"en":"c","ar":"ج"}}'`;
  const heroSql = (id, specialties) => `insert into public.heroes (id, name, title, roles, lanes, difficulty, overview, phase_tips, game_version_id, specialties, is_published)
    values ('${id}', '{"en":"Estes","ar":"إستيس"}', '{"en":"Moon Elf King","ar":"ملك الجان"}', '{support}', '{roam}', 'medium', '{"en":"Healer","ar":"هيلر"}', ${tips}, '1.9.62', '${specialties}', false) returning id`;

  check('008: admin creates a hero with localized specialties', (await as('authenticated', ADMIN, heroSql('estes', '[{"en":"Heal","ar":"علاج"}]'))).rows.length === 1);
  await expectError('008: a specialty without Arabic is rejected', () => as('authenticated', ADMIN, heroSql('estes-2', '[{"en":"Heal","ar":""}]')));
  await expectError('008: specialties must be a list', () => as('authenticated', ADMIN, heroSql('estes-3', '{"en":"Heal","ar":"علاج"}')));
  await expectError('008: at most 6 specialties', () => as('authenticated', ADMIN, heroSql('estes-4', JSON.stringify(Array.from({ length: 7 }, () => ({ en: 'x', ar: 'س' }))))));
  check('008: hero insert audited with the admin as actor', (await db.query(`select actor_id from public.audit_logs where table_name = 'heroes' and action = 'insert' and record_id = 'estes'`)).rows[0]?.actor_id === ADMIN);

  check('008: drafts are hidden from guests', (await as('anon', null, `select id from public.heroes where id = 'estes'`)).rows.length === 0);
  await as('authenticated', ADMIN, `update public.heroes set is_published = true where id = 'estes'`);
  for (const [slot, n] of [['passive', 'Recovery'], ['s1', 'Moonlight Immersion']]) {
    await as('authenticated', ADMIN, `insert into public.hero_skills (id, hero_id, slot, name, description) values ('estes-${slot}', 'estes', '${slot}', '{"en":"${n}","ar":"${n}"}', '{"en":"d","ar":"و"}')`);
  }
  await as('authenticated', ADMIN, `insert into public.hero_counters (hero_id, counter_hero_id, effectiveness, reason, game_version_id) values ('estes', 'layla', 70, '{"en":"a","ar":"ب"}', '1.9.62'), ('tigreal', 'estes', 60, '{"en":"a","ar":"ب"}', '1.9.62')`);
  check('008: published hero, skills and counters are public', (await as('anon', null, `select id from public.heroes where id = 'estes'`)).rows.length === 1
    && (await as('anon', null, `select id from public.hero_skills where hero_id = 'estes'`)).rows.length === 2
    && (await as('anon', null, `select id from public.hero_counters where hero_id = 'estes' or counter_hero_id = 'estes'`)).rows.length === 2);
  await expectError('008: duplicate skill slot rejected', () => as('authenticated', ADMIN, `insert into public.hero_skills (id, hero_id, slot, name, description) values ('estes-passive-2', 'estes', 'passive', '{"en":"x","ar":"س"}', '{"en":"d","ar":"و"}')`));

  const skillUpd = await as('authenticated', ADMIN, `update public.hero_skills set cooldown_seconds = 12.5, tags = '{heal}' where id = 'estes-s1' returning id`);
  const skillAudit = (await db.query(`select actor_id, old_data, new_data from public.audit_logs where table_name = 'hero_skills' and action = 'update' and record_id = 'estes-s1'`)).rows[0];
  check('008: skill edit audited with old and new values', skillUpd.rows.length === 1 && skillAudit?.actor_id === ADMIN
    && skillAudit.old_data.cooldown_seconds === null && Number(skillAudit.new_data.cooldown_seconds) === 12.5 && skillAudit.new_data.hero_id === 'estes');
  check('008: players cannot edit or add skills', (await as('authenticated', USER, `update public.hero_skills set tags = '{hacked}' where id = 'estes-s1' returning id`)).rows.length === 0);
  await expectError('008: players cannot insert skills', () => as('authenticated', USER, `insert into public.hero_skills (id, hero_id, slot, name, description) values ('estes-s2', 'estes', 's2', '{"en":"x","ar":"س"}', '{"en":"d","ar":"و"}')`));
  check('008: players cannot soft delete heroes', (await as('authenticated', USER, `update public.heroes set deleted_at = now() where id = 'estes' returning id`)).rows.length === 0);

  // Optimistic locking used by the admin: an update guarded by a stale updated_at matches nothing.
  const before = (await db.query(`select updated_at from public.heroes where id = 'estes'`)).rows[0].updated_at.toISOString();
  await as('authenticated', ADMIN, `update public.heroes set tier = 'A' where id = 'estes'`);
  check('008: stale updated_at guard matches no row', (await as('authenticated', ADMIN, `update public.heroes set tier = 'S' where id = 'estes' and updated_at = '${before}' returning id`)).rows.length === 0);

  await as('authenticated', ADMIN, `update public.heroes set deleted_at = now() where id = 'estes'`);
  check('008: trashed hero, its skills and both-direction counters vanish for guests', (await as('anon', null, `select id from public.heroes where id = 'estes'`)).rows.length === 0
    && (await as('anon', null, `select id from public.hero_skills where hero_id = 'estes'`)).rows.length === 0
    && (await as('anon', null, `select id from public.hero_counters where hero_id = 'estes' or counter_hero_id = 'estes'`)).rows.length === 0
    && (await as('authenticated', USER, `select id from public.heroes where id = 'estes'`)).rows.length === 0);
  check('008: other heroes and counters stay visible', (await as('anon', null, `select id from public.hero_counters where hero_id = 'layla' and counter_hero_id = 'tigreal'`)).rows.length === 1);
  check('008: admins still see the trashed hero and its skills', (await as('authenticated', ADMIN, `select id from public.heroes where id = 'estes' and deleted_at is not null`)).rows.length === 1
    && (await as('authenticated', ADMIN, `select id from public.hero_skills where hero_id = 'estes'`)).rows.length === 2);
  const trashAudit = (await db.query(`select old_data, new_data from public.audit_logs where table_name = 'heroes' and record_id = 'estes' order by id desc limit 1`)).rows[0];
  check('008: soft delete is audited', trashAudit?.old_data.deleted_at === null && trashAudit?.new_data.deleted_at !== null);
  await as('authenticated', ADMIN, `update public.heroes set deleted_at = null where id = 'estes'`);
  check('008: restore brings everything back', (await as('anon', null, `select id from public.hero_skills where hero_id = 'estes'`)).rows.length === 2
    && (await as('anon', null, `select id from public.hero_counters where hero_id = 'estes' or counter_hero_id = 'estes'`)).rows.length === 2);

  await as('authenticated', ADMIN, `delete from public.hero_skills where id = 'estes-passive'`);
  const delAudit = (await db.query(`select actor_id, old_data from public.audit_logs where table_name = 'hero_skills' and action = 'delete' and record_id = 'estes-passive'`)).rows[0];
  check('008: skill delete keeps a copy in the audit log', delAudit?.actor_id === ADMIN && delAudit.old_data.name.en === 'Recovery');
  check('008: admins can read the audit log', (await as('authenticated', ADMIN, `select count(*)::int as n from public.audit_logs`)).rows[0].n > 0);
  await expectError('008: audit log is append-only for admins', () => as('authenticated', ADMIN, `delete from public.audit_logs`));
}

const rlsOff = await db.query(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);
check('RLS enabled on every table ' + JSON.stringify(rlsOff.rows), rlsOff.rows.length === 0);
