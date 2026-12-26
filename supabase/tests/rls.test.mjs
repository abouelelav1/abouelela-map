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
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}'::jsonb, email text, last_sign_in_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- Minimal stand-in for Supabase Storage (same table / helper names, RLS on objects).
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id),
    name text not null, owner uuid default auth.uid(), created_at timestamptz default now(), unique (bucket_id, name));
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  grant select on storage.buckets to anon, authenticated;
`);
// Supabase default privileges: every table / function created by a migration is granted to
// anon + authenticated at creation time, so the migrations' own revokes stay in force.
await db.exec(`alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;`);
for (const file of files) {
  try { await db.exec(readFileSync(file, 'utf8')); } catch (e) { console.error('MIGRATION ERROR in', file, e.message, 'pos', e.position, e.where ?? ''); const s = readFileSync(file, 'utf8'); if (e.position) console.error(s.slice(Math.max(0, e.position - 200), Number(e.position) + 100)); process.exit(1); }
}
console.log('MIGRATION OK');
// Automatic rewards would change the exact balances checked below; section 045 turns this back on.
const UNLOCKS = [['profiles', 'profiles_unlock_achievement'], ['player_verifications', 'player_verifications_unlock'], ['user_streaks', 'user_streaks_unlock'], ['tournament_matches', 'tournament_matches_unlock'], ['tournaments', 'tournaments_unlock']];
for (const [tbl, trg] of UNLOCKS) await db.exec(`alter table public.${tbl} disable trigger ${trg}`);

const ADMIN = '00000000-0000-0000-0000-000000000001';
const USER = '00000000-0000-0000-0000-000000000002';
await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${ADMIN}', '{"display_name":"Admin"}'), ('${USER}', '{"display_name":"Ahmed","preferred_locale":"en"}');
  insert into public.admin_roles (user_id, role) values ('${ADMIN}', 'super_admin');
  insert into public.game_versions (id, name, released_at, is_current) values ('1.9.62', '{"en":"Patch 1.9.62","ar":"باتش 1.9.62"}', '2026-11-20', true);
  insert into public.heroes (id, name, title, roles, lanes, difficulty, overview, phase_tips, game_version_id) values
   ('tigreal', '{"en":"Tigreal","ar":"تيجريال"}', '{"en":"Warrior of Dawn","ar":"محارب الفجر"}', '{tank}', '{roam}', 'easy', '{"en":"x","ar":"س"}', '{"early":{"en":"a","ar":"ا"},"mid":{"en":"b","ar":"ب"},"late":{"en":"c","ar":"ج"}}', '1.9.62'),
   ('layla', '{"en":"Layla","ar":"ليلى"}', '{"en":"Malefic Gunner","ar":"المدفعية"}', '{marksman}', '{gold}', 'easy', '{"en":"x","ar":"س"}', '{"early":{"en":"a","ar":"ا"},"mid":{"en":"b","ar":"ب"},"late":{"en":"c","ar":"ج"}}', '1.9.62');
`);

async function as(role, uid, sql, params) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role;'); }
}
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (!cond) process.exitCode = 1; };

// The generated shop seed must load against the real schema and be re-runnable.
{
  const seedSql = readFileSync(fileURLToPath(new URL('../seed/cosmetics.sql', import.meta.url)), 'utf8');
  const bundled = JSON.parse(readFileSync(fileURLToPath(new URL('../../packages/shared/seed/cosmetics.json', import.meta.url)), 'utf8'));
  check('038: the original catalogue ships with the migrations', (await db.query(`select count(*)::int as n from public.cosmetic_items where is_active`)).rows[0].n === bundled.items.length);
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
  values ('mythic-gold', 'avatar_border', 'ذهبي أسطوري', 'Mythic Gold', 'mythic', 1500, '{"stops":["#FBBF24","#B45309"]}') returning id`);
const borderId = border.rows[0].id;
const border2 = await as('authenticated', ADMIN, `insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins) values ('cyber-purple', 'avatar_border', 'سايبر بنفسجي', 'Cyber Purple', 'epic', 600) returning id`);
check('cosmetics catalogue is public', (await as('anon', null, `select * from public.cosmetic_items`)).rows.length === 2);
await expectError('017: an item cannot have a coin and a Play price', () => as('authenticated', ADMIN, `insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins, price_egp) values ('both-prices', 'badge', 'س', 'B', 'rare', 100, 10)`));
const buy = (who, id, key) => as('authenticated', who, `select * from public.purchase_cosmetic_with_coins('${id}', '${key}')`);
await expectError('purchase without coins fails', () => buy(USER, borderId, 'key-00000001'));
await expectError('017: the old one-argument coin purchase is gone', () => as('authenticated', USER, `select public.purchase_cosmetic_with_coins('${borderId}')`));
await expectError('017: credit_wallet is gone', () => as('authenticated', ADMIN, `select public.credit_wallet('${USER}', 'reward', 1000)`));
await expectError('player cannot self-grant a cosmetic', () => as('authenticated', USER, `insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source) values ('${USER}', '${borderId}', 'avatar_border', 'grant')`));
await expectError('player cannot edit own wallet', async () => {
  const r = await as('authenticated', USER, `update public.wallets set coins_balance = 999999 where user_id = '${USER}' returning *`);
  if (r.rows.length === 0) throw new Error('update matched no rows');
});
await expectError('player cannot forge a transaction', () => as('authenticated', USER, `insert into public.wallet_transactions (user_id, kind, coins_delta, coins_balance_after, xp_balance_after) values ('${USER}', 'reward', 1000, 1000, 0)`));
await expectError('017: players cannot grant themselves rewards', () => as('authenticated', USER, `select public.grant_reward('${USER}', 1000, 0, 'self-grant-1')`));
await expectError('017: a reward needs a reference', () => as('authenticated', ADMIN, `select public.grant_reward('${USER}', 1000, 0, '')`));
await as('authenticated', ADMIN, `select public.grant_reward('${USER}', 2000, 50, 'tournament:t1:winner:${USER}', 'launch cup')`);
await as('authenticated', ADMIN, `select public.grant_reward('${USER}', 2000, 50, 'tournament:t1:winner:${USER}', 'launch cup')`);
check('017: the same reward reference pays once', (await as('authenticated', USER, `select coins_balance, xp_balance from public.wallets`)).rows[0]?.coins_balance === 2000);
await expectError('017: Coins can never be bought (store_credit)', () => db.query(`select public.apply_wallet_delta('${USER}', 'store_credit', 100, 0, null, 'bought-1', null)`));
await expectError('017: an invalid idempotency key is refused', () => buy(USER, borderId, 'x'));
const owned = (await buy(USER, borderId, 'key-00000002')).rows[0];
check('coin purchase grants the cosmetic', owned.cosmetic_id === borderId && owned.source === 'coins_purchase');
check('coin purchase debits the catalog price', (await as('authenticated', USER, `select coins_balance from public.wallets`)).rows[0].coins_balance === 500);
const replay = (await buy(USER, borderId, 'key-00000002')).rows[0];
check('017: replaying the same request charges nothing', replay?.cosmetic_id === borderId && (await as('authenticated', USER, `select coins_balance from public.wallets`)).rows[0].coins_balance === 500);
await expectError('buying an owned cosmetic again fails', () => buy(USER, borderId, 'key-00000003'));
await expectError('insufficient coins for the second border', () => buy(USER, border2.rows[0].id, 'key-00000004'));
check('017: balance equals the ledger', (await db.query(`select (select coins_balance from public.wallets where user_id = '${USER}') as bal, (select coalesce(sum(coins_delta), 0)::int from public.wallet_transactions where user_id = '${USER}') as led`)).rows.every((r) => r.bal === r.led));
await expectError('017: the ledger cannot be edited', () => db.query(`update public.wallet_transactions set coins_delta = 99999 where user_id = '${USER}'`));
await expectError('017: the ledger cannot be deleted', () => db.query(`delete from public.wallet_transactions where user_id = '${USER}'`));
check('wallet ledger records purchase', (await as('authenticated', USER, `select kind from public.wallet_transactions order by id`)).rows.map((r) => r.kind).join() === 'reward,cosmetic_purchase');
await as('authenticated', USER, `select public.equip_cosmetic('${borderId}')`);
check('equipped cosmetic visible publicly without balances', (await as('anon', null, `select * from public.public_equipped_cosmetics`)).rows.length === 1 && !('coins_balance' in ((await as('anon', null, `select * from public.public_equipped_cosmetics`)).rows[0] ?? {})));
await expectError('cannot equip an unowned cosmetic', () => as('authenticated', USER, `select public.equip_cosmetic('${border2.rows[0].id}')`));
await as('authenticated', ADMIN, `select public.grant_cosmetic('${USER}', '${border2.rows[0].id}', 'reward')`);
await as('authenticated', USER, `select public.equip_cosmetic('${border2.rows[0].id}')`);
check('equipping swaps within a type', (await as('authenticated', USER, `select count(*)::int as n from public.user_cosmetics where is_equipped`)).rows[0].n === 1);
check('players cannot read other wallets', (await as('authenticated', OTHER, `select * from public.wallets where user_id = '${USER}'`)).rows.length === 0);
{
  // Two purchases in parallel from the same balance: only one may succeed.
  await as('authenticated', ADMIN, `select public.grant_reward('${OTHER}', 600, 0, 'race-test-grant')`);
  const results = await Promise.allSettled([buy(OTHER, border2.rows[0].id, 'race-key-0001'), buy(OTHER, border2.rows[0].id, 'race-key-0002')]);
  const bal = (await db.query(`select coins_balance from public.wallets where user_id = '${OTHER}'`)).rows[0].coins_balance;
  check('017: parallel purchases cannot overspend', results.filter((r) => r.status === 'fulfilled').length === 1 && bal === 0);
}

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

// =====================================================================================
// MOBA PRO 009 + 011: seasonal verification & payment orders
// =====================================================================================
const P = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
const players = Array.from({ length: 14 }, (_, i) => P(i + 1));
await db.exec(`insert into auth.users (id) values ${players.map((id) => `('${id}')`).join(',')};`);
const submitVerification = (uid, mlbb = uid.slice(-6).replace(/^0+/, '') + '1234', matches = 1500) =>
  as('authenticated', uid, `insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, preferred_roles, favorite_hero_ids, screenshot_url)
    values ('${uid}', '${mlbb}', '2001', ${matches}, '{mage}', '{layla}', '${uid}/profile.jpg') returning id, status, expires_at`);
const approve = (id) => as('authenticated', ADMIN, `select * from public.approve_player_verification('${id}', 'ok')`);
const verifyPlayer = async (uid, mlbb, matches) => approve((await submitVerification(uid, mlbb, matches)).rows[0].id);
{
  const [v1, v2] = players;
  const forged = await as('authenticated', v1, `insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url, status, expires_at, reviewed_by)
    values ('${v1}', '55500011', '2001', 900, '${v1}/shot.jpg', 'approved', now() + interval '1 year', '${v1}') returning id, status, expires_at, reviewed_by`);
  check('011: forged approval on insert is reset to pending', forged.rows[0].status === 'pending' && forged.rows[0].expires_at === null && forged.rows[0].reviewed_by === null);
  const reqId = forged.rows[0].id;
  await expectError('011: a player cannot approve their own verification', () => as('authenticated', v1, `select public.approve_player_verification('${reqId}')`));
  await expectError('011: the old 3-argument approve RPC is gone', () => as('authenticated', v1, `select public.approve_player_verification('${reqId}', '${v1}', 'self')`));
  await expectError('011: guests cannot call approve', () => as('anon', null, `select public.approve_player_verification('${reqId}')`));
  check('011: players cannot update their verification status', (await as('authenticated', v1, `update public.player_verifications set status = 'approved' where id = '${reqId}' returning id`).catch(() => ({ rows: [] }))).rows.length === 0);
  await expectError('011: only one pending request at a time', () => submitVerification(v1, '55500012'));
  await expectError('011: screenshot must be an own upload, not a URL', () => as('authenticated', v2, `insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url) values ('${v2}', '55500013', '2001', 10, 'https://evil.example/x.jpg')`));
  await expectError("011: screenshot cannot point at another player's folder", () => as('authenticated', v2, `insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url) values ('${v2}', '55500013', '2001', 10, '${v1}/shot.jpg')`));
  await expectError('055: the rank screenshot must be an own upload too', () => as('authenticated', v2, `insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url, screenshot_rank_url, screenshot_heroes_url) values ('${v2}', '55500013', '2001', 10, '${v2}/a.jpg', '${v1}/b.jpg', '${v2}/c.jpg')`));
  check('011: other players cannot read a verification', (await as('authenticated', v2, `select id from public.player_verifications where user_id = '${v1}'`)).rows.length === 0);
  check('011: admins read the review queue', (await as('authenticated', ADMIN, `select id from public.player_verifications where status = 'pending'`)).rows.length >= 1);

  const approved = (await approve(reqId)).rows[0];
  check('055: an approval does not run out and records the admin', approved.status === 'approved' && new Date(approved.expires_at).getUTCFullYear() === 2099 && approved.reviewed_by === ADMIN);
  check('011: approval is audited with the admin as actor', (await db.query(`select actor_id from public.audit_logs where table_name = 'player_verifications' and record_id = '${reqId}' and action = 'update' order by id desc limit 1`)).rows[0]?.actor_id === ADMIN);
  check('010: has_active_verification is true after approval', (await as('authenticated', v1, `select public.has_active_verification('${v1}') as ok`)).rows[0].ok === true);
  await expectError('011: approving twice is refused', () => approve(reqId));

  const clash = (await as('authenticated', v2, `insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url, screenshot_rank_url, screenshot_heroes_url) values ('${v2}', '55500011', '2001', 10, '${v2}/a.jpg', '${v2}/b.jpg', '${v2}/c.jpg') returning id`)).rows[0].id;
  await expectError('011: one MLBB account cannot verify two profiles', () => approve(clash));
  await expectError('011: rejection needs a reason', () => as('authenticated', ADMIN, `select public.reject_player_verification('${clash}', '')`));
  const rejected = (await as('authenticated', ADMIN, `select * from public.reject_player_verification('${clash}', 'Account already verified')`)).rows[0];
  check('011: admin rejection stores the reason', rejected.status === 'rejected' && rejected.reviewer_notes === 'Account already verified');

  await db.exec(`update public.player_verifications set expires_at = now() - interval '1 minute' where id = '${reqId}'`);
  check('010: a verification that was ended stops counting', (await as('authenticated', v1, `select public.has_active_verification('${v1}') as ok`)).rows[0].ok === false);
  check('011: expiry job flips it to expired', (await as('authenticated', ADMIN, `select public.expire_player_verifications() as n`)).rows[0].n >= 1
    && (await db.query(`select status from public.player_verifications where id = '${reqId}'`)).rows[0].status === 'expired');
  await expectError('011: players cannot run the expiry job', () => as('authenticated', v2, `select public.expire_player_verifications()`));
}

{
  const [buyer, other] = [players[0], players[1]];
  await db.query(`insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_egp) values ('play-crown', 'badge', 'تاج', 'Play Crown', 'mythic', 79) on conflict (slug) do nothing`);
  const complete = (ref, productType = 'cosmetic', productRef = 'play-crown', amount = 79) =>
    db.query(`select * from public.complete_google_play_order('${buyer}', '${productType}', '${productRef}', ${amount}, '${ref}')`);
  await expectError('017: players cannot insert payment orders', () => as('authenticated', buyer, `insert into public.payment_orders (user_id, channel, product_type, product_ref_id, amount_egp) values ('${buyer}', 'google_play_billing', 'cosmetic', 'mythic-gold', 79)`));
  await expectError('017: players cannot call the fulfilment RPC', () => as('authenticated', buyer, `select public.complete_google_play_order('${buyer}', 'cosmetic', 'mythic-gold', 79, 'GPA.0000-1111')`));
  await expectError('017: web checkout approval is gone', () => as('authenticated', ADMIN, `select public.approve_web_payment_order(gen_random_uuid(), 'INSTAPAY-1', null)`));
  await expectError('017: below-catalog price is refused', () => complete('GPA.1111-0000', 'cosmetic', 'play-crown', 1));
  await expectError('017: tournament entries are not sellable', () => complete('GPA.2222-0000', 'tournament_entry', 'x', 10));
  await expectError('017: a web channel cannot be stored', () => db.query(`insert into public.payment_orders (user_id, channel, product_type, product_ref_id, amount_egp) values ('${buyer}', 'web_instapay', 'cosmetic', 'mythic-gold', 79)`));
  const order = (await complete('GPA.1234-5678')).rows[0];
  check('017: a verified Play purchase is completed', order.status === 'completed' && order.channel === 'google_play_billing');
  check('017: the cosmetic is granted', (await db.query(`select 1 from public.user_cosmetics uc join public.cosmetic_items ci on ci.id = uc.cosmetic_id where uc.user_id = '${buyer}' and ci.slug = 'play-crown' and uc.source = 'store_purchase'`)).rows.length === 1);
  check('017: the same Google order is idempotent', (await complete('GPA.1234-5678')).rows[0].id === order.id);
  check('011: players cannot mark an order', (await as('authenticated', buyer, `update public.payment_orders set status = 'refunded' where id = '${order.id}' returning id`).catch(() => ({ rows: [] }))).rows.length === 0);
  check('011: the buyer sees the order', (await as('authenticated', buyer, `select id from public.payment_orders where id = '${order.id}'`)).rows.length === 1);
  check('011: other players cannot see an order', (await as('authenticated', other, `select id from public.payment_orders where user_id = '${buyer}'`)).rows.length === 0);
  check('011: admins see all orders', (await as('authenticated', ADMIN, `select id from public.payment_orders where user_id = '${buyer}'`)).rows.length >= 1);
  check('011: order creation is audited', (await db.query(`select 1 from public.audit_logs where table_name = 'payment_orders' and record_id = '${order.id}'`)).rows.length >= 1);
  await expectError('017: tournaments cannot charge an entry fee', () => db.query(`insert into public.tournaments (slug, title, format, team_size, max_participants, best_of, registration_opens_at, registration_closes_at, starts_at, entry_fee_egp, created_by)
    values ('paid-cup', '{"en":"Paid","ar":"مدفوعة"}', 'single_elimination', 1, 8, 1, now(), now() + interval '1 day', now() + interval '2 days', 50, '${ADMIN}')`));
}

// =====================================================================================
// MOBA PRO 012: private storage buckets
// =====================================================================================
{
  const [owner, stranger] = [players[2], players[3]];
  check('012: evidence buckets are private', (await db.query(`select count(*)::int as n from storage.buckets where id in ('verification-screenshots','payment-receipts','match-evidence') and not public`)).rows[0].n === 3);
  const up = await as('authenticated', owner, `insert into storage.objects (bucket_id, name) values ('verification-screenshots', '${owner}/profile.jpg') returning id`);
  check('012: owner uploads into their own folder', up.rows.length === 1);
  await expectError("012: nobody uploads into another player's folder", () => as('authenticated', stranger, `insert into storage.objects (bucket_id, name) values ('verification-screenshots', '${owner}/fake.jpg')`));
  await expectError('012: guests cannot upload', () => as('anon', null, `insert into storage.objects (bucket_id, name) values ('payment-receipts', 'x/r.jpg')`));
  check('012: strangers cannot read the screenshot', (await as('authenticated', stranger, `select id from storage.objects where name = '${owner}/profile.jpg'`)).rows.length === 0);
  check('012: admins can read it', (await as('authenticated', ADMIN, `select id from storage.objects where name = '${owner}/profile.jpg'`)).rows.length === 1);
  check('012: owners cannot delete evidence', (await as('authenticated', owner, `delete from storage.objects where name = '${owner}/profile.jpg' returning id`)).rows.length === 0);
}

// =====================================================================================
// MOBA PRO 010: teams, LFG, tournaments, missions, support
// =====================================================================================
const [cap, m2, m3, m4, m5, lone, outsider, cap2, n2, n3, n4, n5] = players.slice(2);
await expectError('010: unverified players cannot create a team', () => as('authenticated', cap, `select public.create_team('Nile Kings', 'NK')`));
for (const [i, uid] of [cap, m2, m3, m4, m5, lone, cap2, n2, n3, n4, n5].entries()) await verifyPlayer(uid, `7770${100 + i}`, 1000 + i * 100);
{
  const team = (await as('authenticated', cap, `select * from public.create_team('Nile Kings', 'nk', 'Cairo squad')`)).rows[0];
  check('010: verified captain creates a team (tag normalised)', team.tag === 'NK' && team.captain_id === cap);
  const code = (await as('authenticated', cap, `select code from public.team_invite_codes where team_id = '${team.id}'`)).rows[0]?.code;
  check('010: captain sees the invite code', /^[A-Z0-9]{10}$/.test(code ?? ''));
  check('010: outsiders cannot read invite codes', (await as('authenticated', outsider, `select code from public.team_invite_codes`)).rows.length === 0);
  check('010: teams and rosters are public', (await as('anon', null, `select id from public.teams where id = '${team.id}'`)).rows.length === 1);
  await expectError('010: unverified players cannot join', () => as('authenticated', outsider, `select public.join_team('${code}')`));
  for (const uid of [m2, m3, m4, m5]) await as('authenticated', uid, `select public.join_team('${code}')`);
  await expectError('010: wrong invite code is refused', () => as('authenticated', lone, `select public.join_team('AAAAAAAAAA')`));
  await expectError('010: players cannot add themselves to a roster directly', () => as('authenticated', lone, `insert into public.team_members (team_id, user_id) values ('${team.id}', '${lone}')`));
  await expectError('010: captain cannot leave without transferring', () => as('authenticated', cap, `select public.leave_team('${team.id}')`));
  await expectError('010: members cannot remove others', () => as('authenticated', m2, `select public.remove_team_member('${team.id}', '${m3}')`));
  check('010: duplicate team name is refused', await as('authenticated', cap2, `select public.create_team('nile kings', 'NK2')`).then(() => false, () => true));

  // LFG
  const post = (await as('authenticated', lone, `insert into public.lfg_posts (user_id, kind, roles, rank, server_id, total_matches) values ('${lone}', 'player_looking_for_team', '{mage,support}', 'mythic', '9999', 999999) returning total_matches, server_id`)).rows[0];
  check('010: LFG match count and server come from the verification', post.total_matches === 1500 && post.server_id === '2001');
  await expectError('010: unverified players cannot post LFG', () => as('authenticated', outsider, `insert into public.lfg_posts (user_id, kind, roles, rank, server_id, total_matches) values ('${outsider}', 'player_looking_for_team', '{tank}', 'epic', '1', 1)`));
  await expectError('010: only the captain can post for a team', () => as('authenticated', m2, `insert into public.lfg_posts (user_id, kind, team_id, roles, rank, server_id, total_matches) values ('${m2}', 'team_looking_for_player', '${team.id}', '{tank}', 'epic', '1', 1)`));
  for (let i = 0; i < 2; i++) await as('authenticated', lone, `insert into public.lfg_posts (user_id, kind, roles, rank, server_id, total_matches) values ('${lone}', 'player_looking_for_team', '{tank}', 'epic', '1', 1)`);
  await expectError('010: at most 3 live LFG posts', () => as('authenticated', lone, `insert into public.lfg_posts (user_id, kind, roles, rank, server_id, total_matches) values ('${lone}', 'player_looking_for_team', '{tank}', 'epic', '1', 1)`));
  check('010: signed-in players browse LFG, guests do not', (await as('authenticated', cap, `select id from public.lfg_posts`)).rows.length === 3 && (await as('anon', null, `select id from public.lfg_posts`)).rows.length === 0);

  // Team tournament registration rules
  const teamCup = (await as('authenticated', ADMIN, `insert into public.tournaments (slug, title, team_size, max_participants, registration_opens_at, registration_closes_at, starts_at, status)
    values ('cairo-5v5', '{"en":"Cairo 5v5","ar":"كأس القاهرة 5v5"}', 5, 8, now() - interval '1 hour', now() + interval '1 day', now() + interval '2 days', 'registration') returning id`)).rows[0].id;
  await expectError('010: members cannot register the team', () => as('authenticated', m2, `select public.register_for_tournament('${teamCup}', '${team.id}')`));
  await db.exec(`update public.player_verifications set expires_at = now() - interval '1 second' where user_id = '${m5}'`);
  await expectError('010: every roster player needs an active verification', () => as('authenticated', cap, `select public.register_for_tournament('${teamCup}', '${team.id}')`));
  await db.exec(`update public.player_verifications set expires_at = now() + interval '30 days' where user_id = '${m5}' and status = 'approved'`);
  const teamReg = (await as('authenticated', cap, `select * from public.register_for_tournament('${teamCup}', '${team.id}')`)).rows[0];
  check('010: verified team registers with a locked roster of 5', teamReg.status === 'registered' && teamReg.roster.length === 5);
  const team2 = (await as('authenticated', cap2, `select * from public.create_team('Delta Wolves', 'DW')`)).rows[0];
  const code2 = (await as('authenticated', cap2, `select code from public.team_invite_codes where team_id = '${team2.id}'`)).rows[0].code;
  for (const uid of [n2, n3, n4, m2]) await as('authenticated', uid, `select public.join_team('${code2}')`);
  await expectError('010: a player cannot play for two rosters in one tournament', () => as('authenticated', cap2, `select public.register_for_tournament('${teamCup}', '${team2.id}')`));
  await expectError('010: locked rosters cannot change during the tournament', () => as('authenticated', m2, `select public.leave_team('${team.id}')`));
}

{
  // Solo knockout: 5 players → 8-slot bracket, 3 byes.
  const draft = (await as('authenticated', ADMIN, `insert into public.tournaments (slug, title, team_size, max_participants, best_of, registration_opens_at, registration_closes_at, starts_at)
    values ('solo-cup', '{"en":"Solo Cup","ar":"كأس الفردي"}', 1, 5, 3, now() - interval '1 hour', now() + interval '1 day', now() + interval '2 days') returning id`)).rows[0].id;
  check('010: draft tournaments are hidden from players', (await as('anon', null, `select id from public.tournaments where id = '${draft}'`)).rows.length === 0);
  await expectError('010: registration is closed while in draft', () => as('authenticated', lone, `select public.register_for_tournament('${draft}')`));
  await as('authenticated', ADMIN, `update public.tournaments set status = 'registration' where id = '${draft}'`);
  await expectError('010: unverified players cannot register', () => as('authenticated', outsider, `select public.register_for_tournament('${draft}')`));
  await expectError('010: players cannot insert registrations directly', () => as('authenticated', outsider, `insert into public.tournament_registrations (tournament_id, user_id, roster) values ('${draft}', '${outsider}', '{${outsider}}')`));
  const solo = [lone, cap2, n2, n3, n4];
  const regs = {};
  for (const uid of solo) regs[uid] = (await as('authenticated', uid, `select id from public.register_for_tournament('${draft}')`)).rows[0].id;
  await expectError('010: registering twice is refused', () => as('authenticated', lone, `select public.register_for_tournament('${draft}')`));
  await expectError('010: full tournaments refuse new players', () => as('authenticated', n5, `select public.register_for_tournament('${draft}')`));
  const withdrawn = (await as('authenticated', n4, `select status from public.withdraw_registration('${regs[n4]}')`)).rows[0].status;
  check('010: players can withdraw before the start', withdrawn === 'withdrawn');
  regs[n5] = (await as('authenticated', n5, `select id from public.register_for_tournament('${draft}')`)).rows[0].id;
  check('010: a freed slot can be taken', Boolean(regs[n5]));
  const seeds = [lone, cap2, n2, n3, n5];
  for (const [i, uid] of seeds.entries()) await as('authenticated', ADMIN, `update public.tournament_registrations set seed = ${i + 1} where id = '${regs[uid]}'`);

  await expectError('010: players cannot generate brackets', () => as('authenticated', lone, `select public.generate_tournament_bracket('${draft}')`));
  const made = (await as('authenticated', ADMIN, `select public.generate_tournament_bracket('${draft}') as n`)).rows[0].n;
  const matches = (await as('anon', null, `select id, round, position, participant_a, participant_b, winner_id, status, is_bye from public.tournament_matches where tournament_id = '${draft}' order by round, position`)).rows;
  const at = (r, p) => matches.find((m) => m.round === r && m.position === p);
  check('010: 5 players make an 8-slot bracket (7 matches)', made === 7 && matches.length === 7);
  check('010: top 3 seeds get byes that advance at once', matches.filter((m) => m.is_bye).length === 3
    && at(2, 0).participant_a === regs[lone] && at(2, 1).participant_a === regs[cap2] && at(2, 1).participant_b === regs[n2]);
  check('010: seed 4 vs seed 5 is the only first-round game', at(1, 1).status === 'ready' && at(1, 1).participant_a === regs[n3] && at(1, 1).participant_b === regs[n5]);
  check('010: round 2 match between two bye winners is ready', at(2, 1).status === 'ready' && at(2, 0).status === 'pending');
  check('010: tournament moved to in progress', (await as('anon', null, `select status from public.tournaments where id = '${draft}'`)).rows[0].status === 'in_progress');
  await expectError('010: registrations close once the bracket exists', () => as('authenticated', outsider, `select public.register_for_tournament('${draft}')`));

  const g = at(1, 1);
  await expectError('010: outsiders cannot report a result', () => as('authenticated', lone, `select public.report_match_result('${g.id}', '${regs[n3]}', 2::smallint, 0::smallint, '${lone}/r.jpg')`));
  await expectError('010: a best-of-3 win needs 2 games', () => as('authenticated', n3, `select public.report_match_result('${g.id}', '${regs[n3]}', 1::smallint, 0::smallint, '${n3}/r.jpg')`));
  await expectError('010: a result needs screenshot evidence', () => as('authenticated', n3, `select public.report_match_result('${g.id}', '${regs[n3]}', 2::smallint, 1::smallint, null)`));
  await expectError("010: evidence cannot be someone else's upload", () => as('authenticated', n3, `select public.report_match_result('${g.id}', '${regs[n3]}', 2::smallint, 1::smallint, '${n5}/r.jpg')`));
  check('010: players cannot write match results directly', (await as('authenticated', n3, `update public.tournament_matches set winner_id = '${regs[n3]}', status = 'completed' where id = '${g.id}' returning id`).catch(() => ({ rows: [] }))).rows.length === 0);
  const reported = (await as('authenticated', n3, `select status from public.report_match_result('${g.id}', '${regs[n3]}', 2::smallint, 1::smallint, '${n3}/result.jpg')`)).rows[0].status;
  check('010: a captain reports, the match waits for the opponent', reported === 'awaiting_confirmation');
  await expectError('010: the reporter cannot confirm their own result', () => as('authenticated', n3, `select public.confirm_match_result('${g.id}')`));
  const disputed = (await as('authenticated', n5, `select status from public.dispute_match_result('${g.id}', 'Opponent left at 1-1, screenshot is edited', '${n5}/proof.jpg')`)).rows[0].status;
  check('010: the opponent can dispute with evidence', disputed === 'open'
    && (await as('anon', null, `select status from public.tournament_matches where id = '${g.id}'`)).rows[0].status === 'disputed');
  check('010: disputes are visible to the two sides and admins only', (await as('authenticated', n5, `select id from public.match_disputes`)).rows.length === 1
    && (await as('authenticated', lone, `select id from public.match_disputes`)).rows.length === 0);
  await expectError('010: players cannot resolve disputes', () => as('authenticated', n5, `select public.admin_resolve_match('${g.id}', '${regs[n5]}', 1::smallint, 2::smallint)`));
  await as('authenticated', ADMIN, `select public.admin_resolve_match('${g.id}', '${regs[n5]}', 1::smallint, 2::smallint, 'Replay reviewed')`);
  const afterResolve = (await as('anon', null, `select participant_b, status from public.tournament_matches where id = '${at(2, 0).id}'`)).rows[0];
  check('010: admin decision completes the match and advances the winner', afterResolve.participant_b === regs[n5] && afterResolve.status === 'ready'
    && (await db.query(`select status, resolved_by from public.match_disputes where match_id = '${g.id}'`)).rows[0].resolved_by === ADMIN);
  check('010: match results are audited with the admin actor', (await db.query(`select actor_id from public.audit_logs where table_name = 'tournament_matches' and record_id = '${g.id}' order by id desc limit 1`)).rows[0]?.actor_id === ADMIN);

  // Play out: semi-finals and final with report + confirm.
  const play = async (matchId, winnerUid, loserUid) => {
    const m = (await as('anon', null, `select participant_a from public.tournament_matches where id = '${matchId}'`)).rows[0];
    const [sa, sb] = m.participant_a === regs[winnerUid] ? [2, 0] : [0, 2];
    await as('authenticated', winnerUid, `select public.report_match_result('${matchId}', '${regs[winnerUid]}', ${sa}::smallint, ${sb}::smallint, '${winnerUid}/w.jpg')`);
    await as('authenticated', loserUid, `select public.confirm_match_result('${matchId}')`);
  };
  await play(at(2, 0).id, lone, n5);
  await play(at(2, 1).id, n2, cap2);
  const final = (await as('anon', null, `select id, participant_a, participant_b, status from public.tournament_matches where tournament_id = '${draft}' and round = 3`)).rows[0];
  check('010: confirmed semi-finals fill the final', final.participant_a === regs[lone] && final.participant_b === regs[n2] && final.status === 'ready');
  await play(final.id, n2, lone);
  const done = (await as('anon', null, `select status, winner_registration_id from public.tournaments where id = '${draft}'`)).rows[0];
  check('010: confirming the final completes the tournament with its winner', done.status === 'completed' && done.winner_registration_id === regs[n2]);
}

// =====================================================================================
// MOBA PRO 014: direct tournament-match updates are limited to scheduling, and payment
// fulfilment is service-role only.
// =====================================================================================
{
  // The 010 block plays the whole bracket out, so use the finished final: it has both
  // participants, a recorded winner and a score, which lets each guarded column be changed
  // to a *different* value (a no-op update would not exercise the trigger).
  const match = (await db.query(`select id, participant_a, participant_b, winner_id from public.tournament_matches
    where participant_a is not null and participant_b is not null
    order by round desc, position desc limit 1`)).rows[0];
  check('014: a match exists to guard', Boolean(match?.id));

  // Scheduling is the one field a direct UPDATE may still change (admin RLS allows it).
  const rescheduled = await as('authenticated', ADMIN, `update public.tournament_matches set scheduled_at = now() + interval '1 day' where id = '${match.id}' returning id`);
  check('014: an admin can reschedule directly', rescheduled.rows.length === 1);

  // Outcomes and bracket wiring must always go through the audited RPCs.
  await expectError('014: an admin cannot set a winner directly', () => as('authenticated', ADMIN, `update public.tournament_matches set winner_id = '${match.participant_a}' where id = '${match.id}'`));
  await expectError('014: an admin cannot set a score directly', () => as('authenticated', ADMIN, `update public.tournament_matches set score_a = 2, score_b = 0 where id = '${match.id}'`));
  await expectError('014: an admin cannot complete a match directly', () => as('authenticated', ADMIN, `update public.tournament_matches set status = 'disputed' where id = '${match.id}'`));
  await expectError('014: an admin cannot rewire the bracket directly', () => as('authenticated', ADMIN, `update public.tournament_matches set next_match_id = '${match.id}' where id = '${match.id}'`));

  // Players cannot touch matches at all: RLS filters the row out, so the UPDATE matches
  // nothing rather than raising.
  const playerUpdate = await as('authenticated', players[11], `update public.tournament_matches set scheduled_at = now() where id = '${match.id}' returning id`).catch(() => ({ rows: [] }));
  check('014: players cannot update matches directly', playerUpdate.rows.length === 0);
  await expectError('014: players cannot fulfil a payment order directly', () => as('authenticated', players[11], `select public._fulfill_payment_order(null::public.payment_orders)`));
  await expectError('014: guests cannot fulfil a payment order directly', () => as('anon', null, `select public._fulfill_payment_order(null::public.payment_orders)`));
}

{
  // XP missions
  const mission = (await as('authenticated', ADMIN, `insert into public.xp_missions (slug, title, cadence, event_key, target_count, xp_reward)
    values ('open-3-heroes', '{"en":"Open 3 heroes","ar":"افتح 3 أبطال"}', 'daily', 'open_hero', 3, 40) returning id`)).rows[0].id;
  await expectError('010: players cannot create missions', () => as('authenticated', lone, `insert into public.xp_missions (slug, title, cadence, event_key, target_count, xp_reward) values ('x', '{"en":"x","ar":"س"}', 'daily', 'open_hero', 1, 1000)`));
  await expectError('010: server-only events cannot be reported by the app', () => as('authenticated', lone, `select public.record_mission_event('tournament_match_played')`));
  await expectError('010: claiming before completion fails', () => as('authenticated', lone, `select public.claim_mission_reward('${mission}')`));
  for (let i = 0; i < 5; i++) await as('authenticated', lone, `select public.record_mission_event('open_hero')`);
  const prog = (await as('authenticated', lone, `select progress, completed_at from public.user_mission_progress where mission_id = '${mission}'`)).rows[0];
  check('010: progress is capped at the target', prog.progress === 3 && prog.completed_at !== null);
  check('010: players cannot edit mission progress directly', (await as('authenticated', lone, `update public.user_mission_progress set progress = 99, claimed_at = null returning progress`).catch(() => ({ rows: [] }))).rows.length === 0);
  const before = (await as('authenticated', lone, `select xp_balance from public.wallets where user_id = '${lone}'`)).rows[0]?.xp_balance ?? 0;
  check('010: claiming grants the mission XP', (await as('authenticated', lone, `select public.claim_mission_reward('${mission}') as xp`)).rows[0].xp === 40
    && (await as('authenticated', lone, `select xp_balance from public.wallets where user_id = '${lone}'`)).rows[0].xp_balance === before + 40);
  await expectError('010: a reward is claimed once per period', () => as('authenticated', lone, `select public.claim_mission_reward('${mission}')`));
  for (let i = 0; i < 3; i++) await as('authenticated', players[10], `select public.record_mission_event('open_hero')`);
  check('051: a second player can claim the same mission in the same period', (await as('authenticated', players[10], `select public.claim_mission_reward('${mission}') as xp`)).rows[0].xp === 40);
}

{
  // Support tickets
  const [u1, u2] = [players[12], players[13]];
  const tk = (await as('authenticated', u1, `insert into public.support_tickets (user_id, category, subject, status, priority, assigned_to)
    values ('${u1}', 'payment', 'InstaPay transfer not credited', 'resolved', 'urgent', '${u1}') returning id, status, priority, assigned_to`)).rows[0];
  check('010: tickets always open as open / normal / unassigned', tk.status === 'open' && tk.priority === 'normal' && tk.assigned_to === null);
  check('010: other players cannot read a ticket', (await as('authenticated', u2, `select id from public.support_tickets where id = '${tk.id}'`)).rows.length === 0);
  await expectError("010: nobody writes into another player's ticket", () => as('authenticated', u2, `insert into public.support_ticket_messages (ticket_id, author_id, body) values ('${tk.id}', '${u2}', 'hello')`));
  const msg = (await as('authenticated', u1, `insert into public.support_ticket_messages (ticket_id, author_id, body, is_staff) values ('${tk.id}', '${u1}', 'Order ref attached', true) returning is_staff`)).rows[0];
  check('010: players cannot post as staff', msg.is_staff === false);
  const reply = (await as('authenticated', ADMIN, `insert into public.support_ticket_messages (ticket_id, author_id, body) values ('${tk.id}', '${ADMIN}', 'Checking with finance') returning is_staff`)).rows[0];
  check('010: admin replies are marked as staff', reply.is_staff === true);
  check('010: players cannot change ticket status directly', (await as('authenticated', u1, `update public.support_tickets set status = 'resolved' where id = '${tk.id}' returning id`).catch(() => ({ rows: [] }))).rows.length === 0);
  await as('authenticated', u1, `select public.close_my_ticket('${tk.id}')`);
  await expectError('010: closed tickets take no more player messages', () => as('authenticated', u1, `insert into public.support_ticket_messages (ticket_id, author_id, body) values ('${tk.id}', '${u1}', 'one more thing')`));
}

// =====================================================================================
// MOBA PRO 013: reference game facts (dataset schema v2) load into the database
// =====================================================================================
{
  const tips = `'{"early":{"en":"a","ar":"ا"},"mid":{"en":"b","ar":"ب"},"late":{"en":"c","ar":"ج"}}'`;
  await expectError('013: editorial heroes still need an overview', () => db.query(`insert into public.heroes (id, name, title, roles, lanes, difficulty, overview, phase_tips, game_version_id) values ('x-ed', '{"en":"X","ar":"س"}', '{"en":"X","ar":"س"}', '{tank}', '{roam}', 'easy', null, ${tips}, '1.9.62')`));
  await expectError('013: editorial heroes cannot hold an empty rating', () => db.query(`insert into public.heroes (id, name, title, roles, lanes, difficulty, overview, phase_tips, ratings, game_version_id) values ('x-ed2', '{"en":"X","ar":"س"}', '{"en":"X","ar":"س"}', '{tank}', '{roam}', 'easy', '{"en":"o","ar":"و"}', ${tips}, '{"mobility":null}', '1.9.62')`));
  check('013: a facts-only reference hero loads without overview / tips', (await db.query(`insert into public.heroes (id, name, title, roles, lanes, difficulty, overview, phase_tips, ratings, data_source, editorial_status, translation_status, game_version_id, is_published)
    values ('x-ref', '{"en":"X","ar":"س"}', '{"en":"X","ar":"س"}', '{mage}', '{mid}', 'hard', null, null, '{"durability":30,"offense":70,"control":10,"mobility":null,"support":null}', 'reference', 'facts', 'draft', '1.9.62', true) returning id`)).rows.length === 1);
  await expectError('013: editorial counters still need a reason', () => db.query(`insert into public.hero_counters (hero_id, counter_hero_id, effectiveness, reason, game_version_id) values ('x-ref', 'tigreal', 70, null, '1.9.62')`));
  check('013: an official reference matchup loads without a reason', (await db.query(`insert into public.hero_counters (hero_id, counter_hero_id, effectiveness, reason, data_source, game_version_id) values ('x-ref', 'tigreal', 70, null, 'reference', '1.9.62') returning id`)).rows.length === 1);
  await expectError('013: editorial item passives still need a description', () => db.query(`insert into public.items (id, name, category, tier, price, passive, game_version_id) values ('x-item', '{"en":"X","ar":"س"}', 'attack', 3, 100, '{"name":{"en":"P","ar":"ب"},"description":null}', '1.9.62')`));
  check('013: a reference item may know only the passive name', (await db.query(`insert into public.items (id, name, category, tier, price, passive, data_source, translation_status, game_version_id) values ('x-item', '{"en":"X","ar":"س"}', 'attack', 3, 100, '{"name":{"en":"P","ar":"ب"},"description":null}', 'reference', 'draft', '1.9.62') returning id`)).rows.length === 1);

  // The real bundled dataset loads row by row (what the admin snapshot import will do).
  const seed = JSON.parse(readFileSync(fileURLToPath(new URL('../../packages/shared/seed/mlbb-seed.json', import.meta.url)), 'utf8'));
  for (const v of seed.gameVersions) await db.query(`insert into public.game_versions (id, name, released_at, is_current) values ($1, $2, $3, false) on conflict (id) do nothing`, [v.id, JSON.stringify(v.name), v.releasedAt]);
  for (const s of seed.battleSpells) await db.query(`insert into public.battle_spells (id, name, description, cooldown_seconds, recommended_roles, recommended_lanes, tips, data_source, translation_status, game_version_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (id) do nothing`,
    [s.id, JSON.stringify(s.name), JSON.stringify(s.description), s.cooldownSeconds, `{${s.recommendedRoles.join(',')}}`, `{${s.recommendedLanes.join(',')}}`, s.tips ? JSON.stringify(s.tips) : null, s.dataSource, s.translationStatus ?? 'reviewed', s.gameVersionId]);
  let heroes = 0;
  for (const h of seed.heroes) {
    await db.query(`insert into public.heroes (id, name, title, roles, lanes, difficulty, specialties, overview, ratings, phase_tips, combos, recommended_emblem_ids, recommended_spell_ids, tier, is_meta, image_url, data_source, editorial_status, translation_status, game_version_id)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) on conflict (id) do nothing`,
      [h.id, JSON.stringify(h.name), JSON.stringify(h.title), `{${h.roles.join(',')}}`, `{${h.lanes.join(',')}}`, h.difficulty, JSON.stringify(h.specialties), h.overview ? JSON.stringify(h.overview) : null,
       JSON.stringify(h.ratings), h.phaseTips ? JSON.stringify(h.phaseTips) : null, JSON.stringify(h.combos), `{${h.recommendedEmblemIds.join(',')}}`, `{${h.recommendedSpellIds.join(',')}}`,
       h.tier, h.isMeta, h.imageUrl ?? null, h.dataSource, h.editorialStatus ?? 'full', h.translationStatus ?? 'reviewed', h.gameVersionId]);
    heroes++;
  }
  let skills = 0;
  for (const s of seed.heroSkills) {
    await db.query(`insert into public.hero_skills (id, hero_id, slot, name, description, cooldown_seconds, mana_cost, tags, translation_status) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict (id) do nothing`,
      [s.id, s.heroId, s.slot, JSON.stringify(s.name), JSON.stringify(s.description), s.cooldownSeconds, s.manaCost, `{${s.tags.map((t) => `"${t}"`).join(',')}}`, s.translationStatus ?? 'reviewed']);
    skills++;
  }
  let items = 0;
  for (const i of seed.items) {
    await db.query(`insert into public.items (id, name, category, tier, price, stats, passive, when_to_buy, when_not_to_buy, alternative_item_ids, data_source, translation_status, game_version_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) on conflict (id) do nothing`,
      [i.id, JSON.stringify(i.name), i.category, i.tier, i.price, JSON.stringify(i.stats), i.passive ? JSON.stringify(i.passive) : null, i.whenToBuy ? JSON.stringify(i.whenToBuy) : null,
       i.whenNotToBuy ? JSON.stringify(i.whenNotToBuy) : null, `{${i.alternativeItemIds.join(',')}}`, i.dataSource, i.translationStatus ?? 'reviewed', i.gameVersionId]);
    items++;
  }
  let counters = 0;
  for (const c of seed.heroCounters) {
    await db.query(`insert into public.hero_counters (hero_id, counter_hero_id, effectiveness, reason, key_skill_ids, recommended_item_ids, mistakes_to_avoid, data_source, game_version_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict (hero_id, counter_hero_id) do nothing`,
      [c.heroId, c.counterHeroId, c.effectiveness, c.reason ? JSON.stringify(c.reason) : null, `{${c.keySkillIds.join(',')}}`, `{${c.recommendedItemIds.join(',')}}`, c.mistakesToAvoid ? JSON.stringify(c.mistakesToAvoid) : null, c.dataSource, c.gameVersionId]);
    counters++;
  }
  const loaded = (await db.query(`select (select count(*)::int from public.heroes where editorial_status = 'facts') as facts, (select count(*)::int from public.hero_counters where data_source = 'reference') as refc`)).rows[0];
  check(`013: the whole bundled dataset loads (${heroes} heroes, ${skills} skills, ${items} items, ${counters} counters)`, heroes === seed.heroes.length && skills === seed.heroSkills.length && items === seed.items.length && counters === seed.heroCounters.length);
  check(`013: facts-only heroes and reference matchups are labelled (${loaded.facts} facts heroes, ${loaded.refc} reference counters)`, loaded.facts >= 100 && loaded.refc >= 1);
  check('013: guests see published reference heroes', (await as('anon', null, `select id from public.heroes where editorial_status = 'facts'`)).rows.length >= 100);
}

// =====================================================================================
// MOBA PRO 016 + 017: push tokens & notifications inbox
// =====================================================================================
{
  const [alice, bob] = [players[4] ?? players[0], players[5] ?? players[1]];
  const tok = 'ExponentPushToken[abcDEF123_-xyz]';
  check('017: the duplicate user_push_tokens table is gone', (await db.query(`select to_regclass('public.user_push_tokens') as t`)).rows[0].t === null);
  await expectError('016: guests cannot register a push token', () => as('anon', null, `select public.upsert_push_token('${tok}', 'android', 'ar')`));
  await expectError('016: malformed push tokens are refused', () => as('authenticated', alice, `select public.upsert_push_token('not-a-token', 'android', 'ar')`));
  await as('authenticated', alice, `select public.upsert_push_token('${tok}', 'android', 'ar')`);
  check('016: a player registers a push token', (await as('authenticated', alice, `select id from public.push_tokens`)).rows.length === 1);
  check('016: other players cannot read a push token', (await as('authenticated', bob, `select id from public.push_tokens where expo_push_token = '${tok}'`)).rows.length === 0);
  await expectError('016: players cannot insert tokens directly', () => as('authenticated', bob, `insert into public.push_tokens (user_id, expo_push_token, platform) values ('${bob}', 'ExponentPushToken[direct1]', 'android')`));
  await as('authenticated', bob, `select public.upsert_push_token('${tok}', 'android', 'en')`);
  check('016: a device that switches accounts moves its token', (await db.query(`select user_id, locale from public.push_tokens where expo_push_token = '${tok}'`)).rows[0]?.user_id === bob);

  await expectError('016: players cannot write notifications', () => as('authenticated', alice, `insert into public.notifications (user_id, kind, title, body) values ('${bob}', 'announcement', '{"ar":"x","en":"x"}', '{"ar":"x","en":"x"}')`));
  await as('authenticated', ADMIN, `insert into public.notifications (user_id, kind, title, body, route) values ('${alice}', 'announcement', '{"ar":"أهلاً","en":"Hi"}', '{"ar":"تجربة","en":"Test"}', '/tournaments')`);
  check('016: a player reads own notifications only', (await as('authenticated', alice, `select id from public.notifications`)).rows.length === 1
    && (await as('authenticated', bob, `select id from public.notifications`)).rows.length === 0);
  check('016: mark all read', (await as('authenticated', alice, `select public.mark_all_notifications_read() as n`)).rows[0].n === 1
    && (await as('authenticated', alice, `select id from public.notifications where read_at is null`)).rows.length === 0);
}

// =====================================================================================
// MOBA PRO 018: player identity & progression
// =====================================================================================
{
  const [p1, p2] = [players[6], players[7]];
  const nums = (await db.query(`select id, player_number from public.profiles where id in ('${p1}', '${p2}')`)).rows;
  const n1 = nums.find((r) => r.id === p1).player_number;
  check('018: every profile has a public player number', nums.length === 2 && nums.every((r) => Number(r.player_number) >= 1));
  await expectError('018: a player cannot change their number', () => as('authenticated', p1, `update public.profiles set player_number = 1 where id = '${p1}'`));
  check('018: guests can open a player card', (await as('anon', null, `select * from public.get_player_card(${n1})`)).rows[0]?.display_name !== undefined);
  check('018: the card shows no balances', !('coins_balance' in ((await as('anon', null, `select * from public.get_player_card(${n1})`)).rows[0] ?? {})));

  await expectError('018: players cannot award achievements', () => as('authenticated', p1, `select public.award_achievement('${p1}', 'first-steps')`));
  await expectError('018: players cannot insert earned achievements', () => as('authenticated', p1, `insert into public.user_achievements (user_id, achievement_id) select '${p1}', id from public.achievements limit 1`));
  check('018: first award pays', (await as('authenticated', ADMIN, `select public.award_achievement('${p1}', 'first-steps', 'signup') as ok`)).rows[0].ok === true);
  check('018: a second award pays nothing', (await as('authenticated', ADMIN, `select public.award_achievement('${p1}', 'first-steps', 'signup') as ok`)).rows[0].ok === false);
  check('018: achievement reward paid once', (await db.query(`select count(*)::int as n from public.wallet_transactions where user_id = '${p1}' and external_ref like 'achievement:first-steps:%'`)).rows[0].n === 1);
  check('018: the card counts achievements', (await as('anon', null, `select achievements from public.get_player_card(${n1})`)).rows[0].achievements === 1);

  const checkIn = () => as('authenticated', p1, `select * from public.daily_check_in()`);
  await expectError('018: guests cannot check in', () => as('anon', null, `select public.daily_check_in()`));
  check('018: first check-in starts a streak', (await checkIn()).rows[0].current_streak === 1);
  check('018: checking in twice the same day counts once', (await checkIn()).rows[0].current_streak === 1);
  await db.exec(`update public.user_streaks set last_check_in = last_check_in - 2 where user_id = '${p1}'`);
  check('018: one missed day keeps the streak', (await checkIn()).rows[0].current_streak === 2);
  await db.exec(`update public.user_streaks set last_check_in = last_check_in - 3 where user_id = '${p1}'`);
  const reset = (await checkIn()).rows[0];
  check('018: a longer gap restarts the streak, the record stays', reset.current_streak === 1 && reset.longest_streak === 2);
  await expectError('018: players cannot edit their streak', async () => {
    const r = await as('authenticated', p1, `update public.user_streaks set current_streak = 999 returning *`);
    if (r.rows.length === 0) throw new Error('no rows');
  });

  await as('authenticated', p2, `insert into public.user_follows (follower_id, followee_id) values ('${p2}', '${p1}')`);
  await expectError('018: cannot follow on behalf of someone else', () => as('authenticated', p2, `insert into public.user_follows (follower_id, followee_id) values ('${p1}', '${p2}')`));
  await expectError('018: cannot follow yourself', () => as('authenticated', p1, `insert into public.user_follows (follower_id, followee_id) values ('${p1}', '${p1}')`));
  check('018: follower count on the card', (await as('anon', null, `select followers from public.get_player_card(${n1})`)).rows[0].followers === 1);
  check('018: strangers cannot list follows', (await as('authenticated', players[8], `select * from public.user_follows`)).rows.length === 0);

  const board = (await as('anon', null, `select * from public.get_xp_leaderboard(10)`)).rows;
  check('018: leaderboard is public and ranked by XP', board.length >= 1 && board.every((r, i) => i === 0 || board[i - 1].xp >= r.xp));
  check('018: leaderboard shows no ids or balances', board.every((r) => !('id' in r) && !('user_id' in r) && !('coins_balance' in r)));

  // 019: follow by public player number
  const p3 = players[8];
  const n2 = nums.find((r) => r.id === p2).player_number;
  check('019: not following before', (await as('authenticated', p3, `select public.get_follow_state(${n1}) as f`)).rows[0].f === false);
  check('019: follow returns the new follower count', (await as('authenticated', p3, `select public.set_follow(${n1}, true) as n`)).rows[0].n === 2);
  check('019: following after', (await as('authenticated', p3, `select public.get_follow_state(${n1}) as f`)).rows[0].f === true);
  check('019: following twice changes nothing', (await as('authenticated', p3, `select public.set_follow(${n1}, true) as n`)).rows[0].n === 2);
  check('019: follow state is per player', (await as('authenticated', p3, `select public.get_follow_state(${n2}) as f`)).rows[0].f === false);
  check('019: unfollow', (await as('authenticated', p3, `select public.set_follow(${n1}, false) as n`)).rows[0].n === 1);
  await expectError('019: cannot follow yourself by number', () => as('authenticated', p1, `select public.set_follow(${n1}, true)`));
  await expectError('019: unknown player number', () => as('authenticated', p3, `select public.set_follow(99999999, true)`));
  await expectError('019: guests cannot follow', () => as('anon', null, `select public.set_follow(${n1}, true)`));
  await expectError('019: guests cannot read follow state', () => as('anon', null, `select public.get_follow_state(${n1})`));

  // 020: growth analytics
  const inst = '11111111-2222-4333-8444-555555555555';
  const evts = (arr) => `'${JSON.stringify(arr).replace(/'/g, "''")}'::jsonb`;
  const now = new Date().toISOString();
  const logged = (await as('anon', null, `select public.log_analytics_events('${inst}', 'android', '1.1.0', ${evts([
    { name: 'app_open', at: now },
    { name: 'screen_view', screen: '/tournaments', at: now },
    { name: 'BAD NAME', at: now },
    { name: 'screen_view', screen: '/player/:id', props: { own: false }, at: '1999-01-01T00:00:00Z' },
  ])}) as n`)).rows[0].n;
  check('020: guests can send events; bad names are skipped', logged === 3);
  const asUser = (await as('authenticated', p1, `select public.log_analytics_events('${inst}', 'android', '1.1.0', ${evts([{ name: 'tournament_registered', at: now }])}) as n`)).rows[0].n;
  check('020: signed-in events count', asUser === 1);
  check('020: events carry the account id when signed in', (await db.query(`select count(*)::int as n from public.analytics_events where name = 'tournament_registered' and user_id = '${p1}'`)).rows[0].n === 1);
  check('020: impossible timestamps are clamped to now', (await db.query(`select count(*)::int as n from public.analytics_events where occurred_at < now() - interval '8 days'`)).rows[0].n === 0);
  await expectError('020: more than 50 events in one batch is refused', () =>
    as('anon', null, `select public.log_analytics_events('${inst}', 'android', '1.1.0', ${evts(Array.from({ length: 51 }, () => ({ name: 'app_open', at: now })))})`));
  await expectError('020: players cannot read raw events', () => as('authenticated', p1, `select * from public.analytics_events`));
  await expectError('020: guests cannot read raw events', () => as('anon', null, `select * from public.analytics_events`));
  await expectError('020: players cannot read the dashboard', () => as('authenticated', p1, `select * from public.analytics_daily_active(30)`));
  const daily = (await as('authenticated', ADMIN, `select * from public.analytics_daily_active(30)`)).rows;
  check('020: admins see daily actives', daily.length >= 1 && daily.some((d) => d.installs >= 1 && d.events >= 4));
  const top = (await as('authenticated', ADMIN, `select * from public.analytics_top_events(30, 10)`)).rows;
  check('020: top events', top.some((r) => r.name === 'screen_view' && r.events === 2));
  const screens = (await as('authenticated', ADMIN, `select * from public.analytics_top_screens(30, 10)`)).rows;
  check('020: top screens with exits', screens.length === 2 && screens.reduce((a, r) => a + r.exits, 0) === 1);
  const funnel = (await as('authenticated', ADMIN, `select * from public.analytics_funnel(array['app_open','screen_view','tournament_registered'], 30)`)).rows;
  check('020: ordered funnel', funnel.length === 3 && funnel[0].installs === 1 && funnel[2].installs === 1);
  await expectError('020: a funnel needs at least 2 steps', () => as('authenticated', ADMIN, `select * from public.analytics_funnel(array['app_open'], 30)`));
  const retention = (await as('authenticated', ADMIN, `select * from public.analytics_retention(30)`)).rows;
  check('020: retention cohort for today', retention.length >= 1 && retention.at(-1).installs >= 1);

  // 019: admins edit achievements (audited); players cannot
  await as('authenticated', ADMIN, `update public.achievements set coins_reward = 75 where slug = 'first-steps'`);
  check('019: achievement edits are audited', (await db.query(`select count(*)::int as n from public.audit_logs where table_name = 'achievements' and action = 'update'`)).rows[0].n >= 1);
  let playerEdited = false;
  try {
    playerEdited = (await as('authenticated', p1, `update public.achievements set coins_reward = 9999 where slug = 'first-steps' returning id`)).rows.length > 0;
  } catch {
    playerEdited = false;
  }
  check('019: players cannot edit achievements', !playerEdited && (await db.query(`select coins_reward from public.achievements where slug = 'first-steps'`)).rows[0].coins_reward === 75);
  check('019: paused achievements are hidden from players', await (async () => {
    await as('authenticated', ADMIN, `update public.achievements set is_active = false where slug = 'streak-7'`);
    const seen = (await as('anon', null, `select slug from public.achievements where slug = 'streak-7'`)).rows.length;
    await as('authenticated', ADMIN, `update public.achievements set is_active = true where slug = 'streak-7'`);
    return seen === 0;
  })());
}


// 021: admin user management (search, player file, gifts, suspension, stats)
{
  const GIFTEE = '00000000-0000-4000-9021-000000000001';
  const EDITOR = '00000000-0000-4000-9021-000000000002';
  await db.exec(`insert into auth.users (id, raw_user_meta_data, email) values
    ('${GIFTEE}', '{"display_name":"Gift Target"}', 'gift.target@example.com'),
    ('${EDITOR}', '{"display_name":"Editor"}', 'editor@example.com');
    insert into public.admin_roles (user_id, role) values ('${EDITOR}', 'content_editor');`);
  const num = (await db.query(`select player_number from public.profiles where id = '${GIFTEE}'`)).rows[0].player_number;

  const byEmail = (await as('authenticated', ADMIN, `select * from public.admin_search_users('GIFT.target', 'all', 10, 0)`)).rows;
  check('021: search by email (case-insensitive)', byEmail.length === 1 && byEmail[0].user_id === GIFTEE && Number(byEmail[0].total_count) === 1);
  const byNumber = (await as('authenticated', ADMIN, `select * from public.admin_search_users('${num}', 'all', 10, 0)`)).rows;
  check('021: search by player number puts the exact match first', byNumber[0]?.user_id === GIFTEE);
  const wild = (await as('authenticated', ADMIN, `select * from public.admin_search_users('%', 'all', 10, 0)`)).rows;
  check('021: % is matched literally, not as a wildcard', wild.length === 0);
  check('021: an editor can view the player list', (await as('authenticated', EDITOR, `select * from public.admin_search_users(null, 'admins', 10, 0)`)).rows.length === 2);
  await expectError('021: players cannot search users', () => as('authenticated', USER, `select * from public.admin_search_users('a', 'all', 10, 0)`));
  await expectError('021: players cannot open a player file', () => as('authenticated', USER, `select public.admin_user_detail('${GIFTEE}')`));

  // Coins / XP gifts and corrections
  const gift = (await as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${GIFTEE}', 500, 120, 'Tournament host bonus', 'gift-key-0001')`)).rows[0];
  check('021: admin gift is an admin_adjustment', gift.kind === 'admin_adjustment' && gift.coins_balance_after === 500 && gift.xp_balance_after === 120);
  const again = (await as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${GIFTEE}', 500, 120, 'Tournament host bonus', 'gift-key-0001')`)).rows[0];
  check('021: the same gift key never pays twice', String(again.id) === String(gift.id)
    && (await db.query(`select coins_balance from public.wallets where user_id = '${GIFTEE}'`)).rows[0].coins_balance === 500);
  const minus = (await as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${GIFTEE}', -200, 0, 'Correction', 'gift-key-0002')`)).rows[0];
  check('021: admin can deduct coins', minus.coins_balance_after === 300);
  await expectError('021: cannot deduct below zero', () => as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${GIFTEE}', -999, 0, 'Too much', 'gift-key-0003')`));
  await expectError('021: a reason is required', () => as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${GIFTEE}', 10, 0, ' ', 'gift-key-0004')`));
  await expectError('021: huge amounts are refused', () => as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${GIFTEE}', 1000000, 0, 'Oops', 'gift-key-0005')`));
  await expectError('021: editors cannot gift coins', () => as('authenticated', EDITOR, `select * from public.admin_adjust_wallet('${GIFTEE}', 10, 0, 'Nope', 'gift-key-0006')`));
  await expectError('021: players cannot gift themselves', () => as('authenticated', GIFTEE, `select * from public.admin_adjust_wallet('${GIFTEE}', 10, 0, 'Nope', 'gift-key-0007')`));
  check('021: wallet gifts are audited', (await db.query(`select count(*)::int as n from public.audit_logs where table_name = 'wallets' and record_id = '${GIFTEE}'`)).rows[0].n === 2);

  // Free cosmetics
  const item = (await db.query(`select id from public.cosmetic_items where deleted_at is null order by sort_order limit 1`)).rows[0].id;
  check('021: grant a cosmetic for free', (await as('authenticated', ADMIN, `select public.admin_grant_cosmetic('${GIFTEE}', '${item}', 'Launch gift') as ok`)).rows[0].ok === true
    && (await db.query(`select source from public.user_cosmetics where user_id = '${GIFTEE}' and cosmetic_id = '${item}'`)).rows[0].source === 'grant');
  check('021: granting an owned cosmetic changes nothing', (await as('authenticated', ADMIN, `select public.admin_grant_cosmetic('${GIFTEE}', '${item}', 'Launch gift') as ok`)).rows[0].ok === false);
  check('021: revoke a granted cosmetic', (await as('authenticated', ADMIN, `select public.admin_revoke_cosmetic('${GIFTEE}', '${item}', 'Granted by mistake') as ok`)).rows[0].ok === true);
  await db.exec(`insert into public.user_cosmetics (user_id, cosmetic_id, source) values ('${GIFTEE}', '${item}', 'store_purchase')`);
  await expectError('021: Google Play purchases are never revoked here', () => as('authenticated', ADMIN, `select public.admin_revoke_cosmetic('${GIFTEE}', '${item}', 'Try revoke')`));

  // Achievements by hand pay once
  const ach = (await db.query(`select id, coins_reward from public.achievements where is_active order by sort_order limit 1`)).rows[0];
  const before = (await db.query(`select coins_balance from public.wallets where user_id = '${GIFTEE}'`)).rows[0].coins_balance;
  check('021: award an achievement by hand', (await as('authenticated', ADMIN, `select public.admin_award_achievement('${GIFTEE}', '${ach.id}', 'Event winner') as ok`)).rows[0].ok === true);
  check('021: hand-awarded achievement pays its reward once', (await as('authenticated', ADMIN, `select public.admin_award_achievement('${GIFTEE}', '${ach.id}', 'Event winner') as ok`)).rows[0].ok === false
    && (await db.query(`select coins_balance from public.wallets where user_id = '${GIFTEE}'`)).rows[0].coins_balance === before + ach.coins_reward);

  // Profile edits
  await as('authenticated', ADMIN, `select public.admin_update_profile('${GIFTEE}', 'Clean Name', 'sa', true, 'Offensive name')`);
  const prof = (await db.query(`select display_name, country_code from public.profiles where id = '${GIFTEE}'`)).rows[0];
  check('021: admin edits name and country', prof.display_name === 'Clean Name' && prof.country_code === 'SA');
  await expectError('021: names keep their length rule', () => as('authenticated', ADMIN, `select public.admin_update_profile('${GIFTEE}', 'x', 'EG', false, 'Too short')`));

  // Suspension
  await as('authenticated', ADMIN, `select public.admin_set_suspension('${GIFTEE}', true, 'Cheating in a tournament', 7)`);
  const status = (await as('authenticated', GIFTEE, `select * from public.my_account_status()`)).rows[0];
  check('021: player sees own suspension', status.suspended === true && status.reason === 'Cheating in a tournament' && status.suspended_until !== null);
  const userNumber = (await db.query(`select player_number from public.profiles where id = '${USER}'`)).rows[0].player_number;
  const coinItem = (await db.query(`select id from public.cosmetic_items where price_coins is not null and deleted_at is null and id <> '${item}' order by price_coins limit 1`)).rows[0].id;
  await expectError('021: suspended players cannot follow', () => as('authenticated', GIFTEE, `select public.set_follow(${userNumber}, true)`));
  await expectError('021: suspended players cannot buy with coins', () => as('authenticated', GIFTEE, `select * from public.purchase_cosmetic_with_coins('${coinItem}', 'susp-key-0001')`));
  const giftWhileSuspended = (await as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${GIFTEE}', 5, 0, 'Compensation', 'gift-key-0008')`)).rows[0];
  check('021: admins can still act on a suspended account', giftWhileSuspended.coins_delta === 5);
  await expectError('021: players cannot lift their own suspension', () => as('authenticated', GIFTEE, `update public.profiles set suspended_at = null where id = '${GIFTEE}'`));
  await expectError('021: admin accounts cannot be suspended', () => as('authenticated', ADMIN, `select public.admin_set_suspension('${EDITOR}', true, 'Test reason')`));
  const flagged = (await as('authenticated', ADMIN, `select * from public.admin_search_users(null, 'suspended', 10, 0)`)).rows;
  check('021: suspended filter', flagged.length === 1 && flagged[0].user_id === GIFTEE);
  await as('authenticated', ADMIN, `select public.admin_set_suspension('${GIFTEE}', false, 'Appeal accepted')`);
  check('021: lifting the suspension restores the account', (await as('authenticated', GIFTEE, `select * from public.my_account_status()`)).rows[0].suspended === false);

  // Player file and stats
  const file = (await as('authenticated', EDITOR, `select public.admin_user_detail('${GIFTEE}') as d`)).rows[0].d;
  check('021: player file has wallet, history and cosmetics', file.profile.email === 'gift.target@example.com'
    && file.wallet.coins >= 300 && file.transactions.length >= 3 && file.cosmetics.length === 1
    && file.achievements.length === 1 && file.history.some((h) => h.new_data?.op === 'suspend'));
  const stats = (await as('authenticated', ADMIN, `select public.admin_user_stats() as s`)).rows[0].s;
  check('021: app statistics', stats.total_users >= 4 && stats.admins === 2 && stats.coins_gifted_30d >= 505 && stats.signups_by_day.length === 14);
  await expectError('021: players cannot read app statistics', () => as('authenticated', USER, `select public.admin_user_stats()`));
}


// 022 / ROADMAP 1.7: security review — a regular player cannot tamper with money, rewards or roles
{
  const T = '00000000-0000-4000-9022-000000000001';
  const OTHER_T = '00000000-0000-4000-9022-000000000002';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${T}', '{"display_name":"Tamper"}'), ('${OTHER_T}', '{"display_name":"Victim"}')`);
  const blocked = async (name, sql) => {
    let changed = 0;
    try {
      changed = (await as('authenticated', T, sql)).rows.length;
    } catch {
      changed = 0;
    }
    check('022: ' + name, changed === 0);
  };
  const item = (await db.query(`select id from public.cosmetic_items where deleted_at is null limit 1`)).rows[0].id;
  const ach = (await db.query(`select id from public.achievements limit 1`)).rows[0].id;
  await blocked('cannot raise own coins', `update public.wallets set coins_balance = 999999 where user_id = '${T}' returning user_id`);
  await blocked('cannot write a wallet transaction', `insert into public.wallet_transactions (user_id, kind, coins_delta, xp_delta, coins_balance_after, xp_balance_after) values ('${T}', 'reward', 500, 0, 500, 0) returning id`);
  await blocked('cannot give self a cosmetic', `insert into public.user_cosmetics (user_id, cosmetic_id, source) values ('${T}', '${item}', 'grant') returning user_id`);
  await blocked('cannot give self an achievement', `insert into public.user_achievements (user_id, achievement_id) values ('${T}', '${ach}') returning user_id`);
  await blocked('cannot make self admin', `insert into public.admin_roles (user_id, role) values ('${T}', 'super_admin') returning user_id`);
  await blocked('cannot notify other players', `insert into public.notifications (user_id, kind, title, body) values ('${OTHER_T}', 'gift', '{"ar":"x","en":"x"}', '{"ar":"x","en":"x"}') returning id`);
  await blocked('cannot fake a streak', `update public.user_streaks set current_streak = 999 returning user_id`);
  await blocked('cannot fake mission progress', `update public.user_mission_progress set progress = 999, completed_at = now() returning user_id`);
  await blocked('cannot read the audit log', `select id from public.audit_logs`);
  await blocked('cannot read raw analytics', `select id from public.analytics_events`);
  await blocked('cannot read other profiles', `select id from public.profiles where id = '${OTHER_T}'`);
  await blocked('cannot read another player wallet', `select user_id from public.wallets where user_id = '${OTHER_T}'`);
  await blocked('cannot read other players achievements', `select user_id from public.user_achievements where user_id <> '${T}'`);
  check('022: guests cannot list achievement owners', (await as('anon', null, `select user_id from public.user_achievements`)).rows.length === 0);
  await expectError('022: guests cannot call player RPCs', () => as('anon', null, `select public.claim_mission_reward('${ach}')`));

  // Own notifications: read status only
  await db.exec(`insert into public.notifications (user_id, kind, title, body) values ('${T}', 'gift', '{"ar":"هدية","en":"Gift"}', '{"ar":"x","en":"x"}')`);
  check('022: player can mark own notification read', (await as('authenticated', T, `update public.notifications set read_at = now() where user_id = '${T}' returning id`)).rows.length === 1);
  await expectError('022: player cannot rewrite a notification', () => as('authenticated', T, `update public.notifications set title = '{"ar":"مزيف","en":"Fake"}' where user_id = '${T}'`));

  // Catalog checks: every SECURITY DEFINER function pins search_path; guests reach only the allowed ones
  const noPath = (await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`)).rows.map((r) => r.proname);
  check('022: security definer functions pin search_path ' + JSON.stringify(noPath), noPath.length === 0);
  const ANON_OK = new Set(['device_has_room', 'get_training_leaderboard', 'get_player_names', 'get_group_standings', 'get_tournament_history', 'get_player_profile', 'search_community', 'is_admin', 'is_super_admin', 'current_admin_role', 'get_player_card', 'get_community_feed', 'get_community_comments', 'arcade_status', 'get_arcade_leaderboard', 'get_player_hero_levels', 'get_player_loadout', 'get_worn_borders', 'get_account_marks', 'get_match_lessons', 'get_live_challenge', 'get_xp_leaderboard', 'log_analytics_events', 'record_offer_click', 'mission_period_key']);
  const anonFns = (await db.query(`select distinct p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype and has_function_privilege('anon', p.oid, 'execute')`)).rows
    .map((r) => r.proname).filter((n) => !ANON_OK.has(n));
  check('022: guests can call only public definer functions ' + JSON.stringify(anonFns), anonFns.length === 0);
}


// 024: privacy settings, delete account, notification preferences
{
  const A = '00000000-0000-4000-9024-000000000001';
  const B = '00000000-0000-4000-9024-000000000002';
  const C = '00000000-0000-4000-9024-000000000003';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${A}', '{"display_name":"Private Pat"}'), ('${B}', '{"display_name":"Fan Bob"}'), ('${C}', '{"display_name":"Leaver Lee"}')`);
  const numA = (await db.query(`select player_number from public.profiles where id = '${A}'`)).rows[0].player_number;
  await as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${A}', 0, 500, 'Leaderboard test', 'priv-key-0001')`);
  const onBoard = async () => (await as('anon', null, `select player_number from public.get_xp_leaderboard(100)`)).rows.some((r) => String(r.player_number) === String(numA));
  check('024: public profile is on the leaderboard', await onBoard());

  await as('authenticated', A, `update public.profiles set profile_visibility = 'followers', hide_activity = true where id = '${A}'`);
  check('024: followers-only card hidden from guests', (await as('anon', null, `select * from public.get_player_card(${numA})`)).rows.length === 0);
  check('024: followers-only card hidden from non-followers', (await as('authenticated', B, `select * from public.get_player_card(${numA})`)).rows.length === 0);
  await as('authenticated', B, `select public.set_follow(${numA}, true)`);
  const seen = (await as('authenticated', B, `select * from public.get_player_card(${numA})`)).rows[0];
  check('024: followers see the card, activity hidden', seen && seen.tournaments_played === null && seen.current_streak === null);
  const own = (await as('authenticated', A, `select * from public.get_player_card(${numA})`)).rows[0];
  check('024: the owner always sees full activity', own && own.current_streak !== null);

  await as('authenticated', A, `update public.profiles set profile_visibility = 'private' where id = '${A}'`);
  check('024: private card hidden even from followers', (await as('authenticated', B, `select * from public.get_player_card(${numA})`)).rows.length === 0);
  check('024: admins still see a private card', (await as('authenticated', ADMIN, `select * from public.get_player_card(${numA})`)).rows.length === 1);
  check('024: private profiles leave the leaderboard', !(await onBoard()));
  await as('authenticated', A, `update public.profiles set profile_visibility = 'public', show_on_leaderboard = false where id = '${A}'`);
  check('024: leaderboard opt-out', !(await onBoard()));
  await expectError('024: unknown visibility refused', () => as('authenticated', A, `update public.profiles set profile_visibility = 'secret' where id = '${A}'`));

  // Notification preferences and push targets
  await db.exec(`insert into public.push_tokens (user_id, expo_push_token, platform) values ('${A}', 'ExponentPushToken[prefA]', 'android')`);
  const targets = async (kind) => (await as('authenticated', ADMIN, `select * from public.push_targets(array['${A}']::uuid[], '${kind}')`)).rows.length;
  check('024: pushes go out by default', (await targets('announcement')) === 1);
  await as('authenticated', A, `insert into public.notification_preferences (user_id, announcements) values ('${A}', false)`);
  check('024: muted category gets no push', (await targets('announcement')) === 0 && (await targets('match_resolved')) === 1);
  check('024: account notices and gifts always arrive', (await targets('gift')) === 1 && (await targets('account_notice')) === 1);
  check('024: quiet hours (wrapping midnight)', (await db.query(`select
      public.push_allowed('${A}', 'match_resolved', '2026-12-19 23:30:00+02') as a,
      public.push_allowed('${A}', 'match_resolved', '2026-12-19 12:00:00+02') as b`)).rows[0].a === true);
  await as('authenticated', A, `update public.notification_preferences set quiet_start = 23, quiet_end = 8 where user_id = '${A}'`);
  const q = (await db.query(`select
      public.push_allowed('${A}', 'match_resolved', '2026-12-19 23:30:00+02') as night,
      public.push_allowed('${A}', 'match_resolved', '2026-12-20 07:59:00+02') as dawn,
      public.push_allowed('${A}', 'match_resolved', '2026-12-19 12:00:00+02') as noon,
      public.push_allowed('${A}', 'gift', '2026-12-19 23:30:00+02') as gift`)).rows[0];
  check('024: quiet hours block pushes at night only', q.night === false && q.dawn === false && q.noon === true && q.gift === true);
  await expectError('024: quiet hours need both ends', () => as('authenticated', A, `update public.notification_preferences set quiet_end = null where user_id = '${A}'`));
  await expectError('024: unknown time zone refused', () => as('authenticated', A, `update public.notification_preferences set time_zone = 'Mars/Base' where user_id = '${A}'`));
  check('024: players cannot read others preferences', (await as('authenticated', B, `select user_id from public.notification_preferences`)).rows.length === 0);
  await expectError('024: players cannot list push targets', () => as('authenticated', A, `select * from public.push_targets(array['${A}']::uuid[], 'gift')`));

  // Delete account
  await as('authenticated', ADMIN, `select * from public.admin_adjust_wallet('${C}', 50, 50, 'Before delete', 'del-key-0001')`);
  await as('authenticated', C, `select public.set_follow(${numA}, true)`);
  await expectError('024: deletion needs the typed confirmation', () => as('authenticated', C, `select public.delete_my_account('yes')`));
  await expectError('024: guests cannot delete accounts', () => as('anon', null, `select public.delete_my_account('DELETE')`));
  await expectError('024: admins cannot self-delete', () => as('authenticated', ADMIN, `select public.delete_my_account('DELETE')`));
  await as('authenticated', C, `select public.delete_my_account('DELETE')`);
  const gone = (await db.query(`select
      (select count(*)::int from auth.users where id = '${C}') as users,
      (select count(*)::int from public.profiles where id = '${C}') as profiles,
      (select count(*)::int from public.wallets where user_id = '${C}') as wallets,
      (select count(*)::int from public.wallet_transactions where user_id = '${C}') as txns,
      (select count(*)::int from public.user_follows where follower_id = '${C}') as follows`)).rows[0];
  check('024: delete account removes the user and their data', gone.users === 0 && gone.profiles === 0 && gone.wallets === 0 && gone.txns === 0 && gone.follows === 0);
  await expectError('024: the ledger stays append-only otherwise', () => db.query(`delete from public.wallet_transactions where user_id = '${A}'`));
}


// 025: community search (players, teams, tournaments) — privacy-aware, Arabic-aware
{
  const S1 = '00000000-0000-4000-9025-000000000001';
  const S2 = '00000000-0000-4000-9025-000000000002';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${S1}', '{"display_name":"أحمد الصياد"}'), ('${S2}', '{"display_name":"Hidden Hunter"}')`);
  const n1 = (await db.query(`select player_number from public.profiles where id = '${S1}'`)).rows[0].player_number;
  const search = async (who, q) => (await as(who ? 'authenticated' : 'anon', who, `select public.search_community('${q.replace(/'/g, "''")}', 5) as r`)).rows[0].r;
  check('025: find a player by number', (await search(null, String(n1))).players[0]?.player_number == n1);
  check('025: find a player by #number', (await search(null, '#' + n1)).players[0]?.player_number == n1);
  check('025: Arabic folding (احمد finds أحمد)', (await search(null, 'احمد')).players.some((p) => p.player_number == n1));
  check('025: no internal ids in player results', !JSON.stringify((await search(null, 'احمد')).players).includes(S1));
  await as('authenticated', S2, `update public.profiles set profile_visibility = 'private' where id = '${S2}'`);
  check('025: private players are not searchable', (await search(null, 'Hidden Hunter')).players.length === 0);
  check('025: the owner still finds themself', (await search(S2, 'Hidden Hunter')).players.length === 1);
  check('025: one letter returns nothing', (await search(null, 'a')).players.length === 0);
  check('025: wildcards are literal', (await search(null, '%%')).players.length === 0);
  const team = (await db.query(`select name, tag from public.teams where deleted_at is null limit 1`)).rows[0];
  if (team) check('025: find a team by tag', (await search(null, team.tag.toLowerCase())).teams.some((t) => t.tag === team.tag));
  const tour = (await db.query(`select title->>'en' as en from public.tournaments where deleted_at is null and status <> 'draft' and title ? 'en' limit 1`)).rows[0];
  if (tour) check('025: find a tournament by title', (await search(null, tour.en.slice(0, 6))).tournaments.length >= 1);
  const draftT = (await db.query(`select title->>'en' as en from public.tournaments where status = 'draft' and title ? 'en' limit 1`)).rows[0];
  if (draftT) check('025: draft tournaments stay hidden', !(await search(null, draftT.en)).tournaments.some((t) => t.title?.en === draftT.en && t.status === 'draft'));
}


// 026: full player profile (bio, rank, languages, play times, showcase, activity)
{
  const F = '00000000-0000-4000-9026-000000000001';
  const V = '00000000-0000-4000-9026-000000000002';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${F}', '{"display_name":"Full Profile"}'), ('${V}', '{"display_name":"Viewer"}')`);
  const nF = (await db.query(`select player_number from public.profiles where id = '${F}'`)).rows[0].player_number;
  const ach = (await db.query(`select id, slug from public.achievements where is_active order by sort_order limit 2`)).rows;
  await as('authenticated', ADMIN, `select public.admin_award_achievement('${F}', '${ach[0].id}', 'Profile test')`);
  await as('authenticated', F, `update public.profiles set bio = 'Jungle main from Cairo', in_game_rank = 'mythic', languages = '{ar,en}', play_times = '{evening,late_night}', favorite_roles = '{assassin}', showcased_achievement_ids = array['${ach[0].id}']::uuid[] where id = '${F}'`);
  const prof = (await as('anon', null, `select public.get_player_profile(${nF}) as p`)).rows[0].p;
  check('026: public extras', prof.bio === 'Jungle main from Cairo' && prof.in_game_rank === 'mythic' && prof.languages.length === 2 && prof.roles[0] === 'assassin');
  check('026: showcase and activity', prof.showcase.length === 1 && prof.showcase[0].slug === ach[0].slug && prof.activity.some((e) => e.type === 'achievement'));
  await expectError('026: cannot showcase an unearned achievement', () => as('authenticated', F, `update public.profiles set showcased_achievement_ids = array['${ach[1].id}']::uuid[] where id = '${F}'`));
  await expectError('026: unknown rank refused', () => as('authenticated', F, `update public.profiles set in_game_rank = 'god' where id = '${F}'`));
  await expectError('026: unknown play time refused', () => as('authenticated', F, `update public.profiles set play_times = '{noon}' where id = '${F}'`));
  await expectError('026: bio is short', () => as('authenticated', F, `update public.profiles set bio = repeat('x', 161) where id = '${F}'`));
  await as('authenticated', F, `update public.profiles set hide_activity = true where id = '${F}'`);
  check('026: hidden activity for others', (await as('authenticated', V, `select public.get_player_profile(${nF}) as p`)).rows[0].p.activity === null);
  check('026: the owner keeps their activity', Array.isArray((await as('authenticated', F, `select public.get_player_profile(${nF}) as p`)).rows[0].p.activity));
  await as('authenticated', F, `update public.profiles set profile_visibility = 'private' where id = '${F}'`);
  check('026: private profile returns nothing', (await as('authenticated', V, `select public.get_player_profile(${nF}) as p`)).rows[0].p === null);
}


// 027: tournament reminders + server push delivery bookkeeping
{
  const R1 = '00000000-0000-4000-9027-000000000001';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${R1}', '{"display_name":"Reminder Rita"}')`);
  const tid = (await db.query(`insert into public.tournaments (slug, title, team_size, max_participants, registration_opens_at, registration_closes_at, starts_at, status)
    values ('soon-cup', '{"en":"Soon Cup","ar":"كأس قريب"}', 1, 8, now() - interval '2 days', now() + interval '10 minutes', now() + interval '1 hour', 'registration') returning id`)).rows[0].id;
  await db.exec(`insert into public.tournament_registrations (tournament_id, user_id, roster, status) values ('${tid}', '${R1}', array['${R1}']::uuid[], 'registered')`);
  const first = (await db.query(`select public.queue_tournament_reminders() as n`)).rows[0].n;
  const again = (await db.query(`select public.queue_tournament_reminders() as n`)).rows[0].n;
  check('027: one reminder per player per tournament', first >= 1 && again === 0
    && (await db.query(`select count(*)::int as n from public.notifications where user_id = '${R1}' and kind = 'tournament_reminder'`)).rows[0].n === 1);
  check('027: reminders count as tournament notifications', (await db.query(`select public.notification_category('tournament_reminder') as c`)).rows[0].c === 'tournaments');
  // Server jobs run with no signed-in user (the helper leaves the last test user in the session).
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  await db.exec(`update public.notifications set created_at = now() - interval '5 minutes' where user_id = '${R1}'`);
  await db.exec(`insert into public.push_tokens (user_id, expo_push_token, platform) values ('${R1}', 'ExponentPushToken[rita]', 'android')`);
  const sent = (await db.query(`select public.deliver_pending_pushes() as n`)).rows[0].n;
  check('027: pending pushes are picked up and marked once', sent === 1
    && (await db.query(`select count(*)::int as n from public.notifications where user_id = '${R1}' and push_sent_at is null`)).rows[0].n === 0
    && (await db.query(`select public.deliver_pending_pushes() as n`)).rows[0].n === 0);
  await expectError('027: players cannot trigger reminders', () => as('authenticated', R1, `select public.queue_tournament_reminders()`));
}

// 028: match operations — check-in / no-show, reschedule, running withdrawal, referees
{
  const P = [1, 2, 3, 4].map((i) => `00000000-0000-4000-9028-00000000000${i}`);
  const REF = '00000000-0000-4000-9028-000000000009';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ${[...P, REF].map((id, i) => `('${id}', '{"display_name":"Ops ${i}"}')`).join(',')}`);
  const tid = (await db.query(`insert into public.tournaments (slug, title, team_size, max_participants, best_of, registration_opens_at, registration_closes_at, starts_at, status)
    values ('ops-cup', '{"en":"Ops Cup","ar":"كأس العمليات"}', 1, 4, 3, now() - interval '2 days', now() + interval '1 hour', now() + interval '2 hours', 'registration') returning id`)).rows[0].id;
  const reg = {};
  for (const [i, uid] of P.entries()) {
    reg[uid] = (await db.query(`insert into public.tournament_registrations (tournament_id, user_id, roster, status, seed) values ('${tid}', '${uid}', array['${uid}']::uuid[], 'registered', ${i + 1}) returning id`)).rows[0].id;
  }
  await as('authenticated', ADMIN, `select public.generate_tournament_bracket('${tid}')`);
  const ms = (await db.query(`select id, round, position, participant_a, participant_b from public.tournament_matches where tournament_id = '${tid}' order by round, position`)).rows;
  const [s1, s2, fin] = ms;
  const sideA = (m) => P.find((u) => reg[u] === m.participant_a);
  const sideB = (m) => P.find((u) => reg[u] === m.participant_b);

  // Check-in window and no-show forfeit.
  await db.exec(`update public.tournament_matches set scheduled_at = now() + interval '2 hours' where id = '${s1.id}'`);
  await expectError('028: check-in closed long before the match', () => as('authenticated', sideA(s1), `select public.check_in_match('${s1.id}')`));
  await db.exec(`update public.tournament_matches set scheduled_at = now() - interval '5 minutes' where id = '${s1.id}'`);
  await as('authenticated', sideA(s1), `select public.check_in_match('${s1.id}')`);
  await expectError('028: outsiders cannot check in', () => as('authenticated', REF, `select public.check_in_match('${s1.id}')`));
  const state = (await as('authenticated', sideA(s1), `select public.get_my_match_state('${tid}') as s`)).rows[0].s;
  check('028: my match state shows my check-in', state.match.id === s1.id && state.match.checked_in_me === true && state.match.checked_in_opponent === false && state.can_withdraw === true);
  await expectError('028: players cannot run the no-show job', () => as('authenticated', sideA(s1), `select public.process_no_shows()`));
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  check('028: nothing forfeits inside the grace period', (await db.query(`select public.process_no_shows() as n`)).rows[0].n === 0);
  await db.exec(`update public.tournament_matches set scheduled_at = now() - interval '20 minutes' where id = '${s1.id}'`);
  check('028: a no-show forfeits after the grace period', (await db.query(`select public.process_no_shows() as n`)).rows[0].n === 1);
  const s1Done = (await db.query(`select status, winner_id, forfeit, forfeit_reason, score_a, score_b from public.tournament_matches where id = '${s1.id}'`)).rows[0];
  check('028: forfeit completes with a best-of win for the present side', s1Done.status === 'completed' && s1Done.winner_id === s1.participant_a
    && s1Done.forfeit && s1Done.forfeit_reason === 'no_show' && s1Done.score_a === 2 && s1Done.score_b === 0);
  check('028: the absent side is notified', (await db.query(`select count(*)::int as n from public.notifications where user_id = '${sideB(s1)}' and kind = 'match_update'`)).rows[0].n === 1);

  // Rescheduling.
  const when = `now() + interval '1 day'`;
  await expectError('028: reschedule too soon is refused', () => as('authenticated', sideA(s2), `select public.request_reschedule('${s2.id}', now() + interval '10 minutes')`));
  const rq = (await as('authenticated', sideA(s2), `select * from public.request_reschedule('${s2.id}', ${when}, 'Exams tomorrow')`)).rows[0];
  await expectError('028: one pending request per match', () => as('authenticated', sideB(s2), `select public.request_reschedule('${s2.id}', ${when})`));
  await expectError('028: requester cannot accept own request', () => as('authenticated', sideA(s2), `select public.respond_reschedule('${rq.id}', true)`));
  check('028: requests are private to the two sides', (await as('authenticated', REF, `select id from public.match_reschedule_requests`)).rows.length === 0
    && (await as('authenticated', sideB(s2), `select id from public.match_reschedule_requests`)).rows.length === 1);
  await as('authenticated', sideB(s2), `select public.respond_reschedule('${rq.id}', true)`);
  const moved = (await db.query(`select scheduled_at, (select proposed_at from public.match_reschedule_requests where id = '${rq.id}') as p from public.tournament_matches where id = '${s2.id}'`)).rows[0];
  check('028: accepting moves the match', String(moved.scheduled_at) === String(moved.p));

  // Withdrawal during the tournament forfeits to the opponent and fills the final.
  const forfeited = (await as('authenticated', sideB(s2), `select public.withdraw_from_running_tournament('${tid}') as n`)).rows[0].n;
  const finNow = (await db.query(`select participant_a, participant_b, status from public.tournament_matches where id = '${fin.id}'`)).rows[0];
  check('028: running withdrawal forfeits the open match', forfeited === 1 && finNow.status === 'ready'
    && finNow.participant_a === s1.participant_a && finNow.participant_b === s2.participant_a);
  await expectError('028: cannot withdraw twice', () => as('authenticated', sideB(s2), `select public.withdraw_from_running_tournament('${tid}')`));

  // Double no-show goes to a referee; only admins or this tournament's referees resolve.
  await db.exec(`update public.tournament_matches set scheduled_at = now() - interval '30 minutes' where id = '${fin.id}'`);
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  await db.query(`select public.process_no_shows()`);
  check('028: double no-show is flagged for a referee', (await db.query(`select needs_referee, status from public.tournament_matches where id = '${fin.id}'`)).rows[0].needs_referee === true);
  await expectError('028: non-referees cannot resolve', () => as('authenticated', REF, `select public.admin_resolve_match('${fin.id}', '${finNow.participant_a}', 2::smallint, 1::smallint, 'x')`));
  await expectError('028: players cannot assign referees', () => as('authenticated', REF, `insert into public.tournament_referees (tournament_id, user_id) values ('${tid}', '${REF}')`));
  await as('authenticated', ADMIN, `insert into public.tournament_referees (tournament_id, user_id, assigned_by) values ('${tid}', '${REF}', '${ADMIN}')`);
  await as('authenticated', REF, `select public.admin_resolve_match('${fin.id}', '${finNow.participant_a}', 2::smallint, 1::smallint, 'Both late; replay agreed')`);
  check('028: a referee decision finishes the tournament', (await db.query(`select status, winner_registration_id from public.tournaments where id = '${tid}'`)).rows[0].winner_registration_id === finNow.participant_a);
  check('028: match updates count as tournament notifications', (await db.query(`select public.notification_category('match_update') as c`)).rows[0].c === 'tournaments');
}

// 029: player numbers from #1 + profile photos
{
  const nums = (await db.query(`select player_number from public.profiles order by player_number`)).rows.map((r) => Number(r.player_number));
  check('029: player numbers start at 1 and stay unique', nums[0] >= 1 && nums.every((n) => n < 10000) && new Set(nums).size === nums.length);
  const AV = '00000000-0000-4000-9029-000000000001';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${AV}', '{"display_name":"Avatar Amr"}')`);
  const mine = Number((await db.query(`select player_number from public.profiles where id = '${AV}'`)).rows[0].player_number);
  check('029: new players continue after the highest number', mine === Math.max(...nums) + 1);
  await as('authenticated', AV, `update public.profiles set avatar_url = '${AV}/avatar-1734.webp' where id = '${AV}'`);
  check('029: a player can set their own photo path', (await db.query(`select avatar_url from public.profiles where id = '${AV}'`)).rows[0].avatar_url === `${AV}/avatar-1734.webp`);
  await expectError("029: photo must be in the player's own folder", () => as('authenticated', AV, `update public.profiles set avatar_url = '${ADMIN}/avatar-1.webp' where id = '${AV}'`));
  await expectError('029: photo cannot be an outside URL', () => as('authenticated', AV, `update public.profiles set avatar_url = 'https://evil.example/a.png' where id = '${AV}'`));
  await expectError('029: number still cannot change', () => as('authenticated', AV, `update public.profiles set player_number = 999 where id = '${AV}'`));
  check('029: avatars bucket is public', (await db.query(`select public from storage.buckets where id = 'avatars'`)).rows[0]?.public === true);
}

// 030: official data sync parsers (fixtures shaped like the mobilelegends.com web API)
{
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  const heroes = { code: 0, data: { total: 2, records: [
    { data: { hero_id: 133, hero: { data: { name: 'Hirara', sortlabel: ['Assassin', ''], roadsortlabel: ['Jungling', ''], speciality: ['Chase', 'Finisher'], difficulty: '60', abilityshow: ['40', '70', '40', '60'], story: '<p>A geisha ninja</p>',
      heroskilllist: [{ skilllist: [{ skillname: 'Twin Fans: Ukifune', 'skillcd&cost': '', skilldesc: 'Has <font>two</font> skills', skillicon: 'x' }] }] } },
      relation: { strong: { desc: 'Beats squishies', target_hero_id: [52, 55] }, weak: { desc: 'Struggles vs CC', target_hero_id: [3] } } } },
    { data: { hero_id: 55, hero: { data: { name: "Chang'e", sortlabel: ['Mage', ''], roadsortlabel: ['Mid Lane', ''], speciality: [], difficulty: '30', abilityshow: [], heroskilllist: [] } } } },
  ] } };
  check('030: heroes ingest', (await db.query(`select public.official_ingest_heroes($1::jsonb) as n`, [JSON.stringify(heroes)])).rows[0].n === 2);
  const h = (await db.query(`select * from public.official_heroes where official_id = 133`)).rows[0];
  check('030: hero facts parsed', h.slug === 'hirara' && h.roles[0] === 'assassin' && h.lanes[0] === 'jungle' && h.lore === 'A geisha ninja'
    && h.skills[0].description === 'Has two skills' && h.relations.strong.officialIds.length === 2 && h.ability[1] === 70);
  check("030: slugs match the app (Chang'e → change)", (await db.query(`select slug from public.official_heroes where official_id = 55`)).rows[0].slug === 'change');

  const stats = () => ({ data: { records: [{ data: { bigrank: '101', main_heroid: 133, main_hero: { data: { name: 'Hirara' } }, main_hero_win_rate: 0.530676, main_hero_appearance_rate: 0.008137, main_hero_ban_rate: 0.566949,
    sub_hero: [{ heroid: 55, hero_index: 1, increase_win_rate: 0.024111, hero_win_rate: 0.504489 }], sub_hero_last: [{ heroid: 69, hero_index: 1, increase_win_rate: -0.10, hero_win_rate: 0.49 }] } }] } });
  await db.query(`select public.official_ingest_stats($1::jsonb, 7::smallint, 0::smallint)`, [JSON.stringify(stats(0))]);
  await db.query(`select public.official_ingest_stats($1::jsonb, 7::smallint, 1::smallint)`, [JSON.stringify(stats(1))]);
  const st = (await db.query(`select * from public.official_hero_stats where slug = 'hirara' and bigrank = 101 and window_days = 7`)).rows[0];
  check('030: stats + counters + teammates merged in one row', Number(st.win_rate) === 0.5307 && Number(st.ban_rate) === 0.5669
    && st.counters_top[0].slug === 'change' && st.counters_bottom[0].officialId === 69 && st.teammates_top[0].delta === 0.0241);

  const html = '<div>1. New Hero</div><div>[Dori] (↑)</div><div>2. Hero Adjustments</div><div><span>[Masha](↓)</span></div><div>[Skill 2] (↓)</div><div>Slow Effect: 50% for 1s &gt;&gt; 30% for 1.5s</div><div>[Ruby] (↑)</div><div>Cooldown: 40-30s &gt;&gt; 36-24s</div><div>[X.Borg] (~)</div><div>3. Battlefield Adjustments</div><div>[Turtle] (~)</div>';
  const art = { data: { records: [{ id: 3774759, data: { title: '2.2.38 PATCH NOTES', start_time: 1797408000000, body: html } }] } };
  check('030: patch article ingest', (await db.query(`select public.official_ingest_article($1::jsonb) as v`, [JSON.stringify(art)])).rows[0].v === '2.2.38');
  const pc = (await db.query(`select hero_changes from public.official_patches where version = '2.2.38'`)).rows[0].hero_changes;
  check('030: buffs / nerfs parsed per hero, battlefield excluded', pc.length === 3 && pc[0].slug === 'masha' && pc[0].direction === 'nerf'
    && pc[0].lines.includes('Slow Effect: 50% for 1s >> 30% for 1.5s') && pc[1].direction === 'buff' && pc[2].slug === 'x-borg' && pc[2].direction === 'adjust');
  check('030: official data is public to read', (await as('anon', null, `select slug from public.official_hero_stats`)).rows.length === 1);
  await expectError('030: players cannot write official data', () => as('authenticated', '00000000-0000-4000-9029-000000000001', `insert into public.official_patches (version, title) values ('9.9.8', 'y')`));
  await expectError('030: players cannot start a sync', () => as('authenticated', '00000000-0000-4000-9029-000000000001', `select public.admin_official_sync_now()`));
}

// 031: patch import from the admin dashboard + news detection
{
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  const news = { data: { records: [{ id: 3900001, data: { title: '2.2.50 PATCH NOTES', start_time: 1798000000000 } }, { id: 3900002, data: { title: 'Punishment for Cheating', start_time: 1 } }] } };
  check('031: news list records new patches only', (await db.query(`select public.official_ingest_news($1::jsonb) as n`, [JSON.stringify(news)])).rows[0].n === 1
    && (await db.query(`select jsonb_array_length(hero_changes) as n from public.official_patches where version = '2.2.50'`)).rows[0].n === 0);
  const text = ['2.2.50 PATCH NOTES', '1. New Hero', '[Dori] (↑)', '2. Hero Adjustments', '[Layla] (↑)', '[Skill 1] (↑)', 'Damage: 100 >> 120', '[Fanny] (↓)', 'Cooldown: 5s >> 6s', '3. Battlefield Adjustments', '[Turtle] (~)'].join('\n');
  const res = (await as('authenticated', ADMIN, `select public.admin_import_patch('2.2.50', $1, '2026-12-30') as r`, [text])).rows[0].r;
  check('031: admin pastes patch notes', res.heroes === 2 && res.buffs === 1 && res.nerfs === 1);
  check('031: details stored for the app', (await db.query(`select hero_changes from public.official_patches where version = '2.2.50'`)).rows[0].hero_changes[1].lines[0] === 'Cooldown: 5s >> 6s');
  await expectError('031: players cannot import patches', () => as('authenticated', '00000000-0000-4000-9029-000000000001', `select public.admin_import_patch('2.2.51', $1)`, [text]));
  await expectError('031: text without adjustments is refused', () => as('authenticated', ADMIN, `select public.admin_import_patch('2.2.52', 'hello')`));
}

// 032: grand championship — groups (round robin, BO3, win = 1 point) then playoffs
{
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  const P = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `00000000-0000-4000-9032-00000000000${i}`);
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ${P.map((id, i) => `('${id}', '{"display_name":"GC ${i + 1}"}')`).join(',')}`);
  const tid = (await db.query(`insert into public.tournaments (slug, title, team_size, max_participants, best_of, format, group_count, advance_per_group, registration_opens_at, registration_closes_at, starts_at, status)
    values ('grand-champ', '{"en":"Grand Championship","ar":"البطولة الكبرى"}', 1, 16, 3, 'groups_playoffs', 2, 2, now() - interval '2 days', now() + interval '1 hour', now() + interval '2 hours', 'registration') returning id`)).rows[0].id;
  const reg = {};
  for (const [i, uid] of P.slice(0, 6).entries()) {
    reg[uid] = (await db.query(`insert into public.tournament_registrations (tournament_id, user_id, roster, substitutes, status, seed) values ('${tid}', '${uid}', array['${uid}']::uuid[], ${i === 0 ? `array['${P[6]}','${P[7]}']::uuid[]` : `'{}'`}, 'registered', ${i + 1}) returning id`)).rows[0].id;
  }
  await expectError('032: single-elim generator refuses a groups event', () => as('authenticated', ADMIN, `select public.generate_tournament_bracket('${tid}')`));
  await expectError('032: players cannot generate groups', () => as('authenticated', P[0], `select public.generate_group_stage('${tid}')`));
  const made = (await as('authenticated', ADMIN, `select public.generate_group_stage('${tid}') as n`)).rows[0].n;
  const groups = (await db.query(`select group_label, count(*)::int n from public.tournament_registrations where tournament_id = '${tid}' group by 1 order by 1`)).rows;
  check('032: snake seeding into 2 groups of 3, round robin = 6 matches', made === 6 && groups.length === 2 && groups.every((g) => g.n === 3));
  check('032: seeds 1 and 2 in different groups', (await db.query(`select count(distinct group_label)::int n from public.tournament_registrations where id in ('${reg[P[0]]}', '${reg[P[1]]}')`)).rows[0].n === 2);
  const gm = (await db.query(`select id, participant_a, participant_b from public.tournament_matches where tournament_id = '${tid}' and stage = 'group'`)).rows;
  check('032: every pair meets once', new Set(gm.map((m) => [m.participant_a, m.participant_b].sort().join())).size === 6);
  await expectError('032: playoffs wait for the groups', () => as('authenticated', ADMIN, `select public.generate_playoffs('${tid}')`));
  // Lower seed index wins every group match 2-1 or 2-0.
  const seedOf = Object.fromEntries(P.slice(0, 6).map((u, i) => [reg[u], i]));
  for (const m of gm) {
    const aWins = seedOf[m.participant_a] < seedOf[m.participant_b];
    await as('authenticated', ADMIN, `select public.admin_resolve_match('${m.id}', '${aWins ? m.participant_a : m.participant_b}', ${aWins ? 2 : 1}::smallint, ${aWins ? 1 : 2}::smallint, 'ok')`);
  }
  const st = (await as('anon', null, `select * from public.get_group_standings('${tid}')`)).rows;
  const top = st.filter((r) => r.rank === 1);
  check('032: standings give 1 point per win', top.length === 2 && top.every((r) => r.points === 2 && r.wins === 2 && r.played === 2 && r.game_diff === 2)
    && st.filter((r) => r.rank === 3).every((r) => r.points === 0 && r.losses === 2));
  check('032: tournament still running after groups', (await db.query(`select status from public.tournaments where id = '${tid}'`)).rows[0].status === 'in_progress');
  check('032: playoffs bracket of 4 teams', (await as('authenticated', ADMIN, `select public.generate_playoffs('${tid}') as n`)).rows[0].n === 3);
  const po = (await db.query(`select m.round, m.participant_a, m.participant_b, ra.group_label ga, rb.group_label gb from public.tournament_matches m
    left join public.tournament_registrations ra on ra.id = m.participant_a left join public.tournament_registrations rb on rb.id = m.participant_b
    where m.tournament_id = '${tid}' and m.stage = 'playoff' and m.round = 1`)).rows;
  check('032: semifinals cross groups (A1 vs B2, B1 vs A2)', po.length === 2 && po.every((m) => m.ga !== m.gb));
  // Line-up swap with a substitute.
  await expectError('032: other players cannot change a line-up', () => as('authenticated', P[1], `select public.swap_substitute('${reg[P[0]]}', '${P[0]}', '${P[6]}')`));
  const sw = (await as('authenticated', P[0], `select roster, substitutes from public.swap_substitute('${reg[P[0]]}', '${P[0]}', '${P[6]}')`)).rows[0];
  check('032: captain swaps a starter with a substitute', sw.roster[0] === P[6] && sw.substitutes.includes(P[0]));
  const pm = (await db.query(`select id from public.tournament_matches where tournament_id = '${tid}' and stage = 'playoff' and status = 'ready' limit 1`)).rows[0];
  await as('authenticated', ADMIN, `select public.admin_set_match_time('${pm.id}', now() + interval '3 hours')`);
  check('032: admin schedules a match', (await db.query(`select scheduled_at is not null as ok from public.tournament_matches where id = '${pm.id}'`)).rows[0].ok === true);
}

// 033: CRLF + [Bug Fixes] handling
{
  const t = ['2. Hero Adjustments', '[Masha](↓)', 'Stun Duration: 1s >> 0.5s', '[Khufra] (~)', 'Changed X.', '[Bug Fixes]', '1. Fixed Y'].join('\r\n');
  const r = (await db.query(`select public.official_parse_patch($1) as c`, [t])).rows[0].c;
  check('033: Windows line endings parse', r.length === 2 && r[0].lines[0] === 'Stun Duration: 1s >> 0.5s' && r[1].lines.length === 1);
}

// 035: results log — history, private details, evidence access
{
  const sql = async (q) => (await db.query(q)).rows;
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  const [A, B, REF, OUT] = [1, 2, 3, 4].map((i) => `00000000-0000-4000-9035-00000000000${i}`);
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ${[A, B, REF, OUT].map((id, i) => `('${id}', '{"display_name":"H ${i + 1}"}')`).join(',')}`);
  const tid = (await sql(`insert into public.tournaments (slug, title, team_size, max_participants, best_of, registration_opens_at, registration_closes_at, starts_at, status)
    values ('history-cup', '{"en":"History Cup","ar":"كأس السجل"}', 1, 4, 3, now() - interval '2 days', now() + interval '1 hour', now() + interval '2 hours', 'registration') returning id`))[0].id;
  const reg = {};
  for (const u of [A, B]) reg[u] = (await sql(`insert into public.tournament_registrations (tournament_id, user_id, roster, status) values ('${tid}', '${u}', array['${u}']::uuid[], 'registered') returning id`))[0].id;
  await db.exec(`insert into public.tournament_referees (tournament_id, user_id) values ('${tid}', '${REF}')`);
  const mk = async (pos) => (await sql(`insert into public.tournament_matches (tournament_id, round, position, participant_a, participant_b, status) values ('${tid}', 1, ${pos}, '${reg[A]}', '${reg[B]}', 'ready') returning id`))[0].id;
  // advance_match_winner needs somewhere to go; a spare final keeps the tournament open.
  const fin = (await sql(`insert into public.tournament_matches (tournament_id, round, position) values ('${tid}', 2, 0) returning id`))[0].id;
  const m1 = await mk(0); const m2 = await mk(1); const m3 = await mk(2);
  await db.exec(`update public.tournament_matches set next_match_id = '${fin}', next_slot = 'a' where id in ('${m1}', '${m2}', '${m3}')`);
  const hist = async (role, uid, match) => (await as(role, uid, `select * from public.get_tournament_history('${tid}', ${match ? `'${match}'` : 'null'})`)).rows;
  const kinds = (rows) => rows.map((r) => `${r.kind}:${r.actor_role}`).reverse().join(' ');

  // m1: report -> dispute -> referee overturns
  await as('authenticated', A, `select public.report_match_result('${m1}', '${reg[A]}', 2::smallint, 1::smallint, '${A}/one.jpg')`);
  await as('authenticated', B, `select public.dispute_match_result('${m1}', 'The screenshot is from another game', '${B}/counter.jpg')`);
  await as('authenticated', REF, `select public.admin_resolve_match('${m1}', '${reg[B]}', 0::smallint, 2::smallint, 'Replay checked')`);
  const mine = await hist('authenticated', B, m1);
  check('035: every step is logged in order with its actor', kinds(mine) === 'reported:side_a disputed:side_b resolved:referee');
  const res = mine.find((r) => r.kind === 'resolved');
  check('035: a decision keeps the note and the overturned score', res.data.note === 'Replay checked' && res.data.previous.score_a === 2 && res.data.score_b === 2);
  const dis = mine.find((r) => r.kind === 'disputed');
  check('035: captains see the reason and both screenshots', dis.reason === 'The screenshot is from another game' && dis.data.evidence_path === `${B}/counter.jpg`
    && mine.find((r) => r.kind === 'reported').data.evidence_path === `${A}/one.jpg`);
  for (const [who, role, uid] of [['guests', 'anon', null], ['other players', 'authenticated', OUT]]) {
    const pub = await hist(role, uid, m1);
    check(`035: ${who} see the timeline without private details`, pub.length === 3 && pub.every((r) => r.reason === null && !('note' in r.data) && !('evidence_path' in r.data))
      && !JSON.stringify(pub).includes('jpg'));
  }

  // m2: report -> confirm;  m3: referee decision with a note but no dispute
  await as('authenticated', B, `select public.report_match_result('${m2}', '${reg[B]}', 1::smallint, 2::smallint, '${B}/two.jpg')`);
  await as('authenticated', A, `select public.confirm_match_result('${m2}')`);
  check('035: a confirmation is credited to the other captain', kinds(await hist('anon', null, m2)) === 'reported:side_b confirmed:side_a');
  await as('authenticated', REF, `select public.admin_resolve_match('${m3}', '${reg[A]}', 2::smallint, 0::smallint, 'Opponent left')`);
  check('035: a note without a dispute is no longer lost', (await hist('authenticated', A, m3))[0].data.note === 'Opponent left');

  // Unattended paths
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  const m4 = await mk(3); const m5 = await mk(4);
  await db.exec(`update public.tournament_matches set next_match_id = '${fin}', next_slot = 'a' where id in ('${m4}', '${m5}')`);
  await db.exec(`update public.tournament_matches set scheduled_at = now() - interval '1 hour', check_in_a_at = now() - interval '1 hour' where id = '${m4}'`);
  await db.exec(`update public.tournament_matches set scheduled_at = now() - interval '1 hour' where id = '${m5}'`);
  await db.query(`select public.process_no_shows()`);
  check('035: the no-show job is logged as the system', kinds(await hist('anon', null, m4)) === 'scheduled:system forfeited:system'
    && kinds(await hist('anon', null, m5)) === 'scheduled:system needs_referee:system');
  await as('authenticated', ADMIN, `update public.tournament_matches set scheduled_at = now() + interval '1 day' where id = '${m5}'`);
  check('035: direct admin scheduling is logged too', (await hist('anon', null, m5))[0].actor_role === 'referee');

  // Tournament-level events
  await as('authenticated', ADMIN, `update public.tournaments set status = 'in_progress' where id = '${tid}'`);
  const all = await hist('anon', null, null);
  check('035: tournament status and sign-ups are in the full history', all.some((r) => r.kind === 'status_changed' && r.data.to === 'in_progress') && all.filter((r) => r.kind === 'registered').length === 2);
  const page = (await as('anon', null, `select id from public.get_tournament_history('${tid}', null, 2)`)).rows;
  check('035: the history is limited', page.length === 2);

  // Nobody edits history
  await expectError('035: players cannot add history', () => as('authenticated', A, `insert into public.tournament_events (tournament_id, kind, actor_role) values ('${tid}', 'resolved', 'referee')`));
  await expectError('035: admins cannot rewrite history', () => as('authenticated', ADMIN, `update public.tournament_events set data = '{}' where tournament_id = '${tid}'`));
  await expectError('035: admins cannot delete history', () => as('authenticated', ADMIN, `delete from public.tournament_events where tournament_id = '${tid}'`));
  check('035: the raw table is for referees only', (await as('authenticated', A, `select id from public.tournament_events`)).rows.length === 0
    && (await as('authenticated', REF, `select id from public.tournament_events where tournament_id = '${tid}'`)).rows.length > 0);

  // Evidence files
  await db.exec(`insert into storage.objects (bucket_id, name, owner) values ('match-evidence', '${A}/one.jpg', '${A}'), ('match-evidence', '${B}/counter.jpg', '${B}'), ('match-evidence', '${A}/unused.jpg', '${A}'), ('verification-screenshots', '${A}/one.jpg', '${A}')`);
  const files = async (uid) => (await as('authenticated', uid, `select bucket_id || ':' || name as f from storage.objects where name like '%9035%' order by 1`)).rows.map((r) => r.f);
  check('035: the opponent can open the evidence of their match only', JSON.stringify(await files(B)) === JSON.stringify([`match-evidence:${A}/one.jpg`, `match-evidence:${B}/counter.jpg`]));
  check('035: referees can open evidence of their tournament', (await files(REF)).length === 2);
  check('035: outsiders cannot open evidence', (await files(OUT)).length === 0);
  check('035: referees can read the dispute', (await as('authenticated', REF, `select id from public.match_disputes where match_id = '${m1}'`)).rows.length === 1
    && (await as('authenticated', OUT, `select id from public.match_disputes where match_id = '${m1}'`)).rows.length === 0);
}

// 036: the public views can be read but never written
{
  const views = (await db.query(`select table_name as v from information_schema.views where table_schema = 'public'`)).rows.map((r) => r.v);
  const writable = [];
  for (const v of views) for (const role of ['anon', 'authenticated']) for (const priv of ['insert', 'update', 'delete', 'truncate'])
    if ((await db.query(`select has_table_privilege('${role}', 'public.${v}', '${priv}') as w`)).rows[0].w) writable.push(`${role}:${v}:${priv}`);
  check('036: no public view is writable ' + JSON.stringify(writable), views.length >= 2 && writable.length === 0);
  await expectError('036: guests cannot rename players through public_profiles', () => as('anon', null, `update public.public_profiles set display_name = 'hacked'`));
  await expectError('036: guests cannot delete players through public_profiles', () => as('anon', null, `delete from public.public_profiles`));
  check('036: guests can still read it', Array.isArray((await as('anon', null, `select id from public.public_profiles`)).rows));
}

// 037: snapshots — consistent copy, restore, retention, no API access
{
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  const one = async (q) => (await db.query(q)).rows[0];
  const id = (await one(`select backup.take_snapshot('daily') as id`)).id;
  const live = (await one(`select count(*)::int as n from public.tournament_matches`)).n;
  check('037: a snapshot holds every row', live > 5 && (await one(`select row_count as n from backup.snapshot_tables where snapshot_id = ${id} and table_name = 'public.tournament_matches'`)).n === live);
  const missing = (await db.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
    and relname not in ('official_hero_stats', 'official_heroes', 'official_sync_requests', 'analytics_events')
    and not exists (select 1 from backup.snapshot_tables where snapshot_id = ${id} and table_name = 'public.' || relname)`)).rows;
  check('037: every other public table is included, plus accounts ' + JSON.stringify(missing), missing.length === 0
    && (await one(`select row_count as n from backup.snapshot_tables where snapshot_id = ${id} and table_name = 'auth.users'`)).n > 0);

  // Every table goes back in unchanged (types, identity and generated columns)
  const bad = [];
  for (const { table_name: t } of (await db.query(`select table_name from backup.snapshot_tables where snapshot_id = ${id}`)).rows) {
    try { await db.query(`select backup.restore_rows(${id}, '${t}', 'overwrite')`); } catch (e) { bad.push(t + ': ' + e.message); }
    const d = await one(`select (select count(*) from ${t})::int as now, (select row_count from backup.snapshot_tables where snapshot_id = ${id} and table_name = '${t}') as then,
      (select count(*)::int from (select to_jsonb(x) from ${t} x except select jsonb_array_elements(rows) from backup.snapshot_tables where snapshot_id = ${id} and table_name = '${t}') q) as changed`);
    if (d.now !== d.then || d.changed) bad.push(`${t}: ${JSON.stringify(d)}`);
  }
  check('037: restoring every table is exact ' + JSON.stringify(bad), bad.length === 0);

  // A wrong delete and a wrong edit
  const before = (await one(`select count(*)::int as n from public.notifications`)).n;
  const ev = (await one(`select count(*)::int as n from public.tournament_events`)).n;
  await db.exec(`delete from public.notifications; update public.profiles set display_name = 'oops' where id = '${USER}'`);
  const back = (await one(`select backup.restore_rows(${id}, 'public.notifications') as n`)).n;
  await db.query(`select backup.restore_rows(${id}, 'public.profiles', 'overwrite')`);
  check('037: deleted rows and wrong edits come back', before > 0 && back === before && (await one(`select display_name as d from public.profiles where id = '${USER}'`)).d !== 'oops');
  check('037: restoring fires no triggers and turns them back on', (await one(`select count(*)::int as n from public.tournament_events`)).n === ev
    && (await one(`select count(*)::int as n from pg_trigger where tgenabled = 'D'`)).n === 0);
  check('037: "missing" leaves newer edits alone', await (async () => {
    await db.exec(`update public.profiles set display_name = 'Newer' where id = '${USER}'`);
    await db.query(`select backup.restore_rows(${id}, 'public.profiles')`);
    return (await one(`select display_name as d from public.profiles where id = '${USER}'`)).d === 'Newer';
  })());

  // Retention
  await db.exec(`update backup.snapshots set taken_at = now() - interval '9 days' where id = ${id}`);
  const keep = (await one(`select backup.take_snapshot('before launch') as id`)).id;
  await db.exec(`update backup.snapshots set taken_at = now() - interval '90 days' where id = ${keep}`);
  const last = (await one(`select backup.take_snapshot() as id`)).id;
  check('037: old daily copies go, named and new ones stay', JSON.stringify((await db.query(`select id from backup.snapshots order by id`)).rows.map((r) => r.id)) === JSON.stringify([keep, last]));

  for (const role of ['anon', 'authenticated']) {
    await expectError(`037: ${role} cannot read snapshots`, () => as(role, USER, `select * from backup.snapshot_tables`));
    await expectError(`037: ${role} cannot take or restore`, () => as(role, USER, `select backup.take_snapshot()`));
  }
}

// 038: live shop
{
  const seeded = (await db.query(`insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins) values ('shop-test', 'badge', 'اختبار', 'Shop Test', 'rare', 250) returning id, price_coins`)).rows[0];
  const SHOPPER = '00000000-0000-4000-8000-0000000380aa';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${SHOPPER}', '{"display_name":"Shopper"}') on conflict do nothing;
    insert into public.wallets (user_id, coins_balance) values ('${SHOPPER}', 1000) on conflict (user_id) do update set coins_balance = 1000`);
  const coins = async () => (await db.query(`select coins_balance as c from public.wallets where user_id = '${SHOPPER}'`)).rows[0].c;
  const buyAt = (price, key) => as('authenticated', SHOPPER, `select * from public.purchase_cosmetic_with_coins('${seeded.id}', '${key}', ${price})`);
  await expectError('038: a changed price is refused', () => buyAt(seeded.price_coins - 1, 'shop-key-0001'));
  check('038: a refused purchase charges nothing', (await coins()) === 1000);
  await buyAt(seeded.price_coins, 'shop-key-0002');
  await buyAt(seeded.price_coins, 'shop-key-0002');
  check('038: buying a catalogue item works and charges once', (await coins()) === 1000 - seeded.price_coins);
  await expectError('038: guests cannot buy', () => as('anon', null, `select public.purchase_cosmetic_with_coins('${seeded.id}', 'shop-key-0003', 1)`));
  await as('authenticated', SHOPPER, `update public.cosmetic_items set price_coins = 1 where id = '${seeded.id}'`).catch(() => undefined);
  check('038: players cannot change prices', (await db.query(`select price_coins as p from public.cosmetic_items where id = '${seeded.id}'`)).rows[0].p === seeded.price_coins);
}

// 039: names, blocks, reports
{
  const ids = ['a1', 'a2', 'a3', 'a4'].map((x) => `00000000-0000-4000-8039-0000000000${x}`);
  const [ANA, BAD, CAP, OUT] = ids;
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${ANA}','{"display_name":"Ana"}'),('${BAD}','{"display_name":"Bad Actor"}'),('${CAP}','{"display_name":"Cap"}'),('${OUT}','{"display_name":"Outsider"}');
    update public.profiles set bio = 'rude words', avatar_url = '${BAD}/avatar-x.jpg' where id = '${BAD}'`);
  const num = async (id) => (await db.query(`select player_number as n from public.profiles where id = '${id}'`)).rows[0].n;
  const [nAna, nBad] = [await num(ANA), await num(BAD)];
  await db.exec(`alter table public.lfg_posts disable trigger user; insert into public.lfg_posts (id, user_id, kind, roles, rank, server_id, total_matches, note)
    values ('00000000-0000-4000-8039-00000000f001', '${BAD}', 'player_looking_for_team', '{mage}', 'epic', '1', 10, 'insulting note'); alter table public.lfg_posts enable trigger user;
    alter table public.teams disable trigger user; alter table public.team_members disable trigger user;
    insert into public.teams (id, name, tag, captain_id) values ('00000000-0000-4000-8039-00000000f002', 'Report Team', 'RPT', '${CAP}');
    insert into public.team_members (team_id, user_id) values ('00000000-0000-4000-8039-00000000f002', '${CAP}') on conflict do nothing;
    alter table public.teams enable trigger user; alter table public.team_members enable trigger user;`);
  const POST = '00000000-0000-4000-8039-00000000f001';
  const TEAM = '00000000-0000-4000-8039-00000000f002';
  const names = async (role, who) => (await as(role, who, `select id, display_name, player_number from public.get_player_names(array['${ids.join("','")}']::uuid[])`)).rows;

  const seen = await names('authenticated', ANA);
  check('039: names of people in teams and LFG are readable', seen.some((r) => r.display_name === 'Cap') && seen.some((r) => r.display_name === 'Bad Actor'));
  check('039: a player who shares nothing stays unnamed', !seen.some((r) => r.id === OUT));
  const guest = await names('anon', null);
  check('039: guests see team members, not LFG authors', guest.some((r) => r.id === CAP) && !guest.some((r) => r.id === BAD));
  check('039: profile rows of others are still closed', (await as('authenticated', ANA, `select id from public.profiles where id = '${BAD}'`)).rows.length === 0);

  await as('authenticated', ANA, `select public.set_follow(${nBad}, true)`);
  await as('authenticated', BAD, `select public.set_follow(${nAna}, true)`);
  await as('authenticated', ANA, `select public.set_block(${nBad}, true)`);
  check('039: blocking ends both follows', (await db.query(`select 1 from public.user_follows where '${ANA}' in (follower_id, followee_id)`)).rows.length === 0);
  const card = async (who, n) => (await as('authenticated', who, `select * from public.get_player_card(${n})`)).rows.length;
  check('039: a block hides both cards', (await card(ANA, nBad)) === 0 && (await card(BAD, nAna)) === 0);
  check('039: others still see both', (await card(OUT, nBad)) === 1 && (await card(OUT, nAna)) === 1);
  check('039: a block hides search results', !JSON.stringify((await as('authenticated', BAD, `select public.search_community('Ana') as r`)).rows[0].r.players).includes('"Ana"'));
  const sees = async (who) => (await as('authenticated', who, `select id from public.lfg_posts where id = '${POST}'`)).rows.length;
  check('039: a block hides LFG posts', (await sees(ANA)) === 0 && (await sees(OUT)) === 1 && (await sees(BAD)) === 1);
  await expectError('039: a blocked player cannot follow', () => as('authenticated', BAD, `select public.set_follow(${nAna}, true)`));
  await expectError('039: nor insert the follow directly', () => as('authenticated', BAD, `insert into public.user_follows (follower_id, followee_id) values ('${BAD}', '${ANA}')`));
  check('039: the blocked player cannot see the block', (await as('authenticated', BAD, `select * from public.user_blocks`)).rows.length === 0 && (await as('authenticated', BAD, `select * from public.my_blocks()`)).rows.length === 0);
  check('039: my list shows whom I blocked', (await as('authenticated', ANA, `select display_name from public.my_blocks()`)).rows[0].display_name === 'Bad Actor');
  await expectError('039: blocks are written only through the function', () => as('authenticated', ANA, `delete from public.user_blocks`));
  await expectError('039: cannot block yourself', () => as('authenticated', ANA, `select public.set_block(${nAna}, true)`));
  await expectError('039: guests cannot block', () => as('anon', null, `select public.set_block(${nBad}, true)`));

  const report = (who, type, target, reason = 'harassment', details = 'null') => as('authenticated', who, `select public.report_content('${type}', '${target}', '${reason}', ${details})`);
  await report(ANA, 'lfg_post', POST, 'harassment', `'he insulted me'`);
  await report(ANA, 'lfg_post', POST);
  await report(OUT, 'lfg_post', POST, 'spam');
  await report(OUT, 'player', nBad);
  await report(OUT, 'team', TEAM, 'hate');
  const open = async () => (await db.query(`select * from public.content_reports where status = 'open' and reported_user_id in ('${BAD}', '${CAP}')`)).rows;
  check('039: a repeated report is not counted twice', (await open()).length === 4);
  check('039: the reported text is kept', (await open()).some((r) => r.snapshot.note === 'insulting note') && (await open()).some((r) => r.snapshot.bio === 'rude words'));
  check('039: players cannot read reports', (await as('authenticated', ANA, `select * from public.content_reports`)).rows.length === 0);
  await expectError('039: cannot report yourself', () => report(BAD, 'player', nBad));
  await expectError('039: unknown reason refused', () => report(ANA, 'player', nBad, 'boring'));
  await expectError('039: unknown target refused', () => report(ANA, 'lfg_post', TEAM));
  await expectError('039: guests cannot report', () => as('anon', null, `select public.report_content('player', '${nBad}', 'spam')`));
  await expectError('039: reports cannot be written directly', () => as('authenticated', ANA, `insert into public.content_reports (reporter_id, reported_user_id, target_type, target_id, reason) values ('${ANA}', '${BAD}', 'player', '1', 'spam')`));

  const first = (await open()).find((r) => r.target_type === 'lfg_post');
  const resolve = (who, id, status, remove = false) => as('authenticated', who, `select public.admin_resolve_report('${id}', '${status}', 'Checked the text', ${remove}) as n`);
  await expectError('039: players cannot decide reports', () => resolve(ANA, first.id, 'dismissed'));
  check('039: one decision closes every report of the post', (await resolve(ADMIN, first.id, 'actioned', true)).rows[0].n === 2);
  check('039: the post is taken down', (await sees(OUT)) === 0);
  await expectError('039: a decided report cannot be changed', () => resolve(ADMIN, first.id, 'dismissed'));
  const pl = (await open()).find((r) => r.target_type === 'player');
  await resolve(ADMIN, pl.id, 'actioned', true);
  const after = (await db.query(`select bio, avatar_url, display_name from public.profiles where id = '${BAD}'`)).rows[0];
  check('039: removing clears the bio and photo only', after.bio === null && after.avatar_url === null && after.display_name === 'Bad Actor');
  const tm = (await open()).find((r) => r.target_type === 'team');
  await expectError('039: dismissing cannot remove content', () => resolve(ADMIN, tm.id, 'dismissed', true));
  await resolve(ADMIN, tm.id, 'actioned', true);
  const team = (await db.query(`select name, tag, deleted_at from public.teams where id = '${TEAM}'`)).rows[0];
  check('039: a reported team gets a neutral name and stays', /^Team [0-9A-F]{8}$/.test(team.name) && team.tag !== 'RPT' && team.deleted_at === null);
  check('039: decisions are audited', (await db.query(`select 1 from public.audit_logs where table_name = 'content_reports'`)).rows.length === 3);

  await db.exec(`insert into public.content_reports (reporter_id, reported_user_id, target_type, target_id, reason) select '${CAP}', '${BAD}', 'player', 'x' || g, 'spam' from generate_series(1, 20) g`);
  await expectError('039: daily report limit', () => report(CAP, 'player', nBad));
  await as('authenticated', ANA, `select public.set_block(${nBad}, false)`);
  check('039: unblocking restores the card', (await card(ANA, nBad)) === 1);
  await as('authenticated', BAD, `select public.delete_my_account('DELETE')`);
  check('039: deleting an account removes reports about it', (await db.query(`select 1 from public.content_reports where reported_user_id = '${BAD}'`)).rows.length === 0);
}

// 040: account deletion removes files
{
  const ME = '00000000-0000-4000-8040-0000000000b1';
  const CUP = '00000000-0000-4000-8040-0000000000c1';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${ME}', '{"display_name":"Leaver"}');
    insert into storage.objects (bucket_id, name, owner) values ('avatars', '${ME}/a.jpg', '${ME}'), ('match-evidence', '${ME}/m.jpg', '${ME}'), ('match-evidence', '${ADMIN}/keep.jpg', '${ADMIN}');`);
  const mine = async () => (await db.query(`select name from storage.objects where name like '${ME}/%'`)).rows.length;
  const wipe = (bucket) => as('authenticated', ME, `delete from storage.objects where bucket_id = '${bucket}' returning id`);
  check('040: evidence cannot be removed normally', (await wipe('match-evidence')).rows.length === 0 && (await mine()) === 2);
  await expectError('040: deletion refuses while files are left', () => as('authenticated', ME, `select public.delete_my_account('DELETE')`));
  await expectError('040: begin needs the typed confirmation', () => as('authenticated', ME, `select public.begin_account_deletion('yes')`));
  await expectError('040: guests cannot begin', () => as('anon', null, `select public.begin_account_deletion('DELETE')`));
  await expectError('040: the check is not callable', () => as('authenticated', ME, `select public._account_deletion_check('${ME}', 'DELETE')`));
  await expectError('040: the window cannot be opened by hand', () => as('authenticated', ME, `insert into public.account_deletions (user_id) values ('${ME}')`));

  await db.exec(`alter table public.tournaments disable trigger user; alter table public.tournament_registrations disable trigger user;
    insert into public.tournaments (id, slug, title, team_size, max_participants, best_of, status, registration_opens_at, registration_closes_at, starts_at)
      values ('${CUP}', 'leaver-cup', '{"ar":"كأس","en":"Cup"}', 1, 8, 3, 'in_progress', now() - interval '3 days', now() - interval '2 days', now() - interval '1 day');
    insert into public.tournament_registrations (tournament_id, user_id, roster, status) values ('${CUP}', '${ME}', array['${ME}']::uuid[], 'registered');
    alter table public.tournaments enable trigger user; alter table public.tournament_registrations enable trigger user;`);
  await expectError('040: evidence stays during a running tournament', () => as('authenticated', ME, `select public.begin_account_deletion('DELETE')`));
  await db.exec(`alter table public.tournaments disable trigger user; update public.tournaments set status = 'completed' where id = '${CUP}'; alter table public.tournaments enable trigger user;`);

  await as('authenticated', ME, `select public.begin_account_deletion('DELETE')`);
  await db.exec(`update public.account_deletions set started_at = now() - interval '16 minutes' where user_id = '${ME}'`);
  check('040: the window closes after 15 minutes', (await wipe('match-evidence')).rows.length === 0);
  await as('authenticated', ME, `select public.begin_account_deletion('DELETE')`);
  await wipe('match-evidence');
  await wipe('avatars');
  check('040: only own files are removed', (await mine()) === 0 && (await db.query(`select 1 from storage.objects where name = '${ADMIN}/keep.jpg'`)).rows.length === 1);
  await as('authenticated', ME, `select public.delete_my_account('DELETE')`);
  check('040: then the account goes', (await db.query(`select 1 from auth.users where id = '${ME}'`)).rows.length === 0);
}

// 041: tournament rewards and sponsors
{
  const id = (n) => `00000000-0000-4000-8041-0000000000${n}`;
  const T = id('f0');
  const P = ['a1', 'a2', 'a3', 'a4', 'a5'].map(id);
  const REG = ['b1', 'b2', 'b3', 'b4'].map(id);
  await db.exec(`insert into auth.users (id) values ${P.map((u) => `('${u}')`).join(',')};
    alter table public.tournaments disable trigger user; alter table public.tournament_registrations disable trigger user; alter table public.tournament_matches disable trigger user;
    insert into public.tournaments (id, slug, title, team_size, max_participants, best_of, status, registration_opens_at, registration_closes_at, starts_at)
      values ('${T}', 'reward-cup', '{"ar":"كأس","en":"Cup"}', 1, 8, 1, 'in_progress', now() - interval '3 days', now() - interval '2 days', now() - interval '1 day');
    insert into public.tournament_registrations (id, tournament_id, user_id, roster, status) values
      ('${REG[0]}', '${T}', '${P[0]}', array['${P[0]}', '${P[4]}']::uuid[], 'registered'), ('${REG[1]}', '${T}', '${P[1]}', array['${P[1]}']::uuid[], 'registered'),
      ('${REG[2]}', '${T}', '${P[2]}', array['${P[2]}']::uuid[], 'registered'), ('${REG[3]}', '${T}', '${P[3]}', array['${P[3]}']::uuid[], 'disqualified');
    insert into public.tournament_matches (id, tournament_id, round, position, participant_a, participant_b, winner_id, score_a, score_b, status) values
      ('${id('c9')}', '${T}', 2, 0, '${REG[0]}', '${REG[1]}', '${REG[0]}', 1, 0, 'completed');
    insert into public.tournament_matches (id, tournament_id, round, position, participant_a, participant_b, winner_id, score_a, score_b, status, next_match_id, next_slot) values
      ('${id('c1')}', '${T}', 1, 0, '${REG[0]}', '${REG[2]}', '${REG[0]}', 1, 0, 'completed', '${id('c9')}', 'a'),
      ('${id('c2')}', '${T}', 1, 1, '${REG[1]}', '${REG[3]}', '${REG[1]}', 1, 0, 'completed', '${id('c9')}', 'b');`);
  const set = (who, list) => as('authenticated', who, `select public.admin_set_tournament_rewards('${T}', '${JSON.stringify(list)}')`);
  const pay = (who = ADMIN) => as('authenticated', who, `select * from public.pay_tournament_rewards('${T}')`);
  const RW = [{ place: 1, coins: 300, xp: 500 }, { place: 2, coins: 100, xp: 200 }, { place: 3, coins: 0, xp: 50 }];
  await expectError('041: players cannot set rewards', () => set(P[0], RW));
  await expectError('041: players cannot write the table', () => as('authenticated', P[0], `insert into public.tournament_rewards values ('${T}', 1, 1, 1)`));
  await expectError('041: rewards are capped', () => set(ADMIN, [{ place: 1, coins: 5001, xp: 0 }]));
  await expectError('041: negative rewards refused', () => set(ADMIN, [{ place: 1, coins: -5, xp: 10 }]));
  await set(ADMIN, [{ place: 1, coins: 1, xp: 1 }]);
  await set(ADMIN, RW);
  check('041: guests read the rewards', (await as('anon', null, `select place from public.tournament_rewards where tournament_id = '${T}'`)).rows.length === 3);
  await expectError('041: an unfinished tournament is not paid', () => pay());
  await db.exec(`update public.tournaments set status = 'completed', winner_registration_id = '${REG[0]}' where id = '${T}';
    insert into public.match_disputes (id, match_id, raised_by_registration, raised_by_user, reason) values ('${id('d1')}', '${id('c9')}', '${REG[1]}', '${P[1]}', 'the score is wrong')`);
  await expectError('041: not paid while a dispute is open', () => pay());
  await db.exec(`update public.match_disputes set status = 'resolved', resolved_at = now() where id = '${id('d1')}'`);
  await expectError('041: players cannot pay', () => pay(P[0]));
  const paid = (await pay()).rows;
  const place = (u) => paid.find((x) => x.user_id === u)?.place;
  check('041: the whole winning roster, the finalist and the semi-finalist are paid', paid.length === 4 && place(P[0]) === 1 && place(P[4]) === 1 && place(P[1]) === 2 && place(P[2]) === 3);
  check('041: a disqualified entry gets nothing', place(P[3]) === undefined);
  const bal = async (u) => (await db.query(`select coins_balance as c, xp_balance as x from public.wallets where user_id = '${u}'`)).rows[0];
  check('041: balances match the rewards', (await bal(P[0])).c === 300 && (await bal(P[0])).x === 500 && (await bal(P[2])).c === 0 && (await bal(P[2])).x === 50);
  await expectError('041: paying twice is refused', () => pay());
  await expectError('041: paid rewards cannot be edited', () => set(ADMIN, []));
  await db.exec(`update public.tournaments set rewards_paid_at = null where id = '${T}'`);
  await pay();
  check('041: even if the mark is lost, nobody is paid twice', (await bal(P[0])).c === 300);
  await db.exec(`alter table public.tournaments enable trigger user; alter table public.tournament_registrations enable trigger user; alter table public.tournament_matches enable trigger user;`);
  await as('authenticated', ADMIN, `update public.tournaments set sponsor_name = 'Cairo Gaming', sponsor_url = 'https://example.com' where id = '${T}'`);
  await expectError('041: sponsor links must be https', () => as('authenticated', ADMIN, `update public.tournaments set sponsor_url = 'javascript:alert(1)' where id = '${T}'`));
  await expectError('041: a sponsor link needs a name', () => as('authenticated', ADMIN, `update public.tournaments set sponsor_name = null where id = '${T}'`));
}

// 042: academy
{
  const { createRun, replay, DAMAGE, DURATION } = await import('../../apps/mobile/src/domain/academy/lasthit.ts');
  const [P, Q] = ['a1', 'a2'].map((x) => `00000000-0000-4000-8042-0000000000${x}`);
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${P}', '{"display_name":"Trainee"}'), ('${Q}', '{"display_name":"Other"}')`);
  const lesson = (who, slug, score) => as('authenticated', who, `select public.save_lesson_result('${slug}', ${score})`);
  await lesson(P, 'the-map', 3);
  await lesson(P, 'the-map', 1);
  const prog = (await as('authenticated', P, `select score, passed from public.academy_progress`)).rows;
  check('042: the best lesson result is kept', prog.length === 1 && prog[0].score === 3 && prog[0].passed === true);
  check('042: progress is private', (await as('authenticated', Q, `select 1 from public.academy_progress`)).rows.length === 0);
  await expectError('042: a score above 3 is refused', () => lesson(P, 'the-map', 4));
  await expectError('042: guests cannot save', () => as('anon', null, `select public.save_lesson_result('the-map', 3)`));

  // The database replays rounds exactly like the app.
  let rnd = 7;
  const next = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647;
  let same = 0;
  for (let k = 0; k < 40; k++) {
    const seed = k === 0 ? 0 : k === 1 ? 2147483647 : Math.floor(next() * 2147483647);
    const run = createRun(seed);
    const taps = [];
    for (let t = 0, free = 0; t < DURATION && taps.length < 190; t += 10) {
      if (t < free) continue;
      run.advance(t);
      for (let slot = 0; slot < 4; slot++) {
        const c = run.creepIn(slot, t);
        if (c && run.hpAt(c, t) <= DAMAGE + (next() < 0.03 ? 60 : 0)) { run.tap(slot, t); taps.push([slot, t]); free = t + 100 + Math.floor(next() * 400); break; }
      }
    }
    const js = replay(seed, taps);
    const sql = (await db.query(`select * from public.replay_training(${seed}, '${JSON.stringify(taps)}')`)).rows[0];
    if (sql.gold === js.gold && sql.last_hits === js.lastHits && js.gold > 0) same++;
    else console.log('replay differs', seed, js, sql);
  }
  check('042: server and app agree on 40 rounds', same === 40);

  const start = async (who) => (await as('authenticated', who, `select * from public.start_training_run()`)).rows[0];
  const finish = (who, id, taps) => as('authenticated', who, `select * from public.finish_training_run('${id}', '${JSON.stringify(taps)}')`);
  const run = await start(P);
  await expectError('042: a round cannot end early', () => finish(P, run.id, []));
  await db.exec(`update public.training_runs set started_at = now() - interval '43 seconds'`);
  await expectError('042: another player cannot finish it', () => finish(Q, run.id, []));
  for (const [name, bad] of [['order', [[0, 500], [0, 400]]], ['slot', [[4, 500]]], ['time', [[0, 40000]]], ['type', [['0', 5]]], ['count', Array.from({ length: 201 }, (_, i) => [0, i])]])
    await expectError(`042: bad taps refused (${name})`, () => finish(P, run.id, bad));
  const game = createRun(run.seed);
  const taps = [];
  for (let t = 0, free = 0; t < DURATION; t += 10) {
    if (t < free) continue;
    game.advance(t);
    const slot = [0, 1, 2, 3].find((x) => { const c = game.creepIn(x, t); return c && game.hpAt(c, t) <= DAMAGE; });
    if (slot !== undefined) { game.tap(slot, t); taps.push([slot, t]); free = t + 300; }
  }
  const res = (await finish(P, run.id, taps)).rows[0];
  check('042: the server scores the round', res.gold === replay(run.seed, taps).gold && res.gold > 0 && res.record === true);
  await expectError('042: a round is saved once', () => finish(P, run.id, taps));
  await expectError('042: scores cannot be written', () => as('authenticated', P, `update public.training_runs set gold = 99999`));
  const boardRows = async () => (await as('anon', null, `select * from public.get_training_leaderboard()`)).rows;
  check('042: guests see the board', (await boardRows()).some((r) => r.display_name === 'Trainee' && r.gold === res.gold));
  await as('authenticated', P, `update public.profiles set show_on_leaderboard = false where id = '${P}'`);
  check('042: leaving the leaderboard hides the score', !(await boardRows()).some((r) => r.display_name === 'Trainee'));

  await expectError('042: players cannot give themselves Pro', () => as('authenticated', P, `insert into public.pro_entitlements values ('${P}', now() + interval '1 year', 'admin')`));
  await expectError('042: players cannot call the grant', () => as('authenticated', P, `select public.admin_grant_pro('${P}', 30, 'please')`));
  await as('authenticated', ADMIN, `select public.admin_grant_pro('${P}', 30, 'beta tester')`);
  check('042: Pro is granted for the days', (await as('authenticated', P, `select active_until > now() + interval '29 days' as ok from public.pro_entitlements`)).rows[0].ok === true);
  check('042: Pro of others is private', (await as('authenticated', Q, `select 1 from public.pro_entitlements`)).rows.length === 0);
}

// 043: protected Pro content, rewarded ads, avatar list, analytics flood -----------------------
{
  const P = '00000000-0000-0000-0000-000000004301';
  const Q = '00000000-0000-0000-0000-000000004302';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${P}', '{"display_name":"Paying"}'), ('${Q}', '{"display_name":"Free"}')`);
  const read = async (who) => (await as('authenticated', who, `select kind, slug, body from public.premium_content`)).rows;
  await db.exec(`insert into public.pro_entitlements values ('${P}', now() + interval '1 day', 'admin')`);
  const content = await read(P);
  check('043: Pro players read the 4 lessons and 5 plans', content.length === 9);
  check('043: Pro lessons are complete', content.filter((r) => r.kind === 'lesson').every((r) => r.body.blocks.length > 3 && r.body.quiz.length === 3 && r.body.quiz.every((q) => q.options[q.answer] && q.why)));
  check('043: role plans have three phases', content.filter((r) => r.kind === 'role_plan').every((r) => r.body.plan.length === 3 && r.body.plan.every((p) => p.steps.length > 0)));
  check('043: other players get nothing', (await read(Q)).length === 0);
  await expectError('043: guests are refused', () => as('anon', null, `select 1 from public.premium_content`));
  await expectError('043: nobody edits it from the app', () => as('authenticated', P, `update public.premium_content set body = '{}'`));
  await db.exec(`update public.pro_entitlements set active_until = now() - interval '1 second' where user_id = '${P}'`);
  check('043: an expired Pro is locked again', (await read(P)).length === 0);

  const make = async (slug, ads) => (await db.query(`insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins, price_ads, is_active, preview_config_json)
    values ('${slug}', 'banner', 'بانر', 'Banner', 'epic', 500, ${ads}, true, '{"stops":["#111111","#222222"]}') returning id`)).rows[0].id;
  const item = await make('ads-banner', 3);
  const other = await make('coins-banner', null);
  const view = async (tx, who = Q, what = item) => (await db.query(`select public.record_ad_view('${who}', '${what}', '${tx}') as r`)).rows[0].r;
  await expectError('043: the app cannot report a view', () => as('authenticated', Q, `select public.record_ad_view('${Q}', '${item}', 'hack-000001')`));
  await expectError('043: the app cannot insert a view', () => as('authenticated', Q, `insert into public.ad_views values ('hack-000002', '${Q}', '${item}')`));
  check('043: a verified view counts once', (await view('tx-000001')) === 'counted' && (await view('tx-000001')) === 'duplicate');
  check('043: items without the option are refused', (await view('tx-000009', Q, other)) === 'not_offered');
  check('043: the last view unlocks the item', (await view('tx-000002')) === 'counted' && (await view('tx-000003')) === 'unlocked');
  check('043: the item is owned, no Coins given', (await db.query(`select source::text from public.user_cosmetics where user_id = '${Q}' and cosmetic_id = '${item}'`)).rows[0]?.source === 'ad_reward'
    && !(await db.query(`select 1 from public.wallet_transactions where user_id = '${Q}' and external_ref not like 'achievement:%'`)).rows.length);
  check('043: no more views after that', (await view('tx-000004')) === 'owned');
  check('043: views of others are private', (await as('authenticated', P, `select 1 from public.ad_views`)).rows.length === 0);
  await db.exec(`update public.cosmetic_items set price_ads = 50 where id = '${item}'`);
  const results = [];
  for (let i = 0; i < 21; i++) results.push(await view(`day-0000${i}`, P));
  check('043: 20 views a day at most', results.slice(0, 20).every((r) => r === 'counted') && results[20] === 'daily_limit');

  await as('authenticated', P, `insert into storage.objects (bucket_id, name) values ('avatars', '${P}/avatar-43.jpg')`);
  const list = async (role, who) => (await as(role, who, `select 1 from storage.objects where bucket_id = 'avatars' and name like '${P}/%'`)).rows.length;
  check('043: only the owner lists avatar files', (await list('authenticated', P)) === 1 && (await list('authenticated', Q)) === 0 && (await list('anon', null)) === 0);

  await db.exec(`insert into public.analytics_events (install_id, name, occurred_at) select gen_random_uuid(), 'app_open', now() from generate_series(1, 20000)`);
  await expectError('043: invented install ids cannot flood analytics', () => as('anon', null, `select public.log_analytics_events(gen_random_uuid(), 'android', '1.1.0', '[{"name":"app_open"}]')`));
}

// 044: posting mute and limits, self-check ----------------------------------------------------
{
  const P = '00000000-0000-0000-0000-000000004401';
  const Q = '00000000-0000-0000-0000-000000004402';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${P}', '{"display_name":"Writer"}'), ('${Q}', '{"display_name":"Reader"}')`);
  const rename = (who, n) => as('authenticated', who, `update public.profiles set display_name = '${n}' where id = '${who}'`);
  const mute = (h, by = ADMIN, who = P) => as('authenticated', by, `select public.admin_set_posting_mute('${who}', ${h}, 'spam posts') as u`);
  await expectError('044: players cannot mute', () => mute(5, Q));
  await expectError('044: players cannot remove a mute', () => as('authenticated', P, `delete from public.posting_mutes`));
  await expectError('044: admins cannot be muted', () => mute(5, ADMIN, ADMIN));
  await expectError('044: hours are limited', () => mute(5000));
  await rename(P, 'Writer One');
  await mute(5);
  await expectError('044: a muted player cannot change text', () => rename(P, 'Writer Two'));
  await as('authenticated', P, `update public.profiles set preferred_locale = 'en' where id = '${P}'`);
  check('044: other settings still work', (await db.query(`select preferred_locale as l from public.profiles where id = '${P}'`)).rows[0].l === 'en');
  check('044: the player is told why', (await as('authenticated', P, `select body->>'en' as b from public.notifications where kind = 'account_notice'`)).rows.some((r) => r.b.includes('spam posts')));
  check('044: mutes are private', (await as('authenticated', Q, `select 1 from public.posting_mutes`)).rows.length === 0);
  await as('authenticated', ADMIN, `update public.profiles set bio = null where id = '${P}'`);
  await mute(0);
  for (let i = 0; i < 9; i++) await rename(P, `Writer ${i}x`);
  await expectError('044: text edits are limited per day', () => rename(P, 'Once more'));
  await rename(Q, 'Reader One');
  await db.exec(`update public.posting_log set created_at = now() - interval '25 hours' where user_id = '${P}'`);
  await rename(P, 'Next day');
  check('044: the limit ends after a day', true);
  await expectError('044: the log is closed', () => as('authenticated', P, `delete from public.posting_log`));

  await db.exec(`delete from public.ops_alerts; delete from public.content_reports; delete from public.match_disputes; delete from backup.snapshots; delete from public.official_hero_stats`);
  check('044: a healthy system raises nothing', (await db.query(`select public.ops_check() as n`)).rows[0].n === 0);
  await db.exec(`insert into backup.snapshots (label, taken_at) values ('old', now() - interval '40 hours')`);
  const told = async () => (await db.query(`select count(*)::int as n from public.notifications where user_id = '${ADMIN}' and title->>'en' = 'Operations alert'`)).rows[0].n;
  const before = await told();
  await db.query(`select public.ops_check()`);
  await db.query(`select public.ops_check()`);
  check('044: a problem is reported once a day', (await told()) === before + 1);
  check('044: only admins read alerts', (await as('authenticated', P, `select 1 from public.ops_alerts`)).rows.length === 0 && (await as('authenticated', ADMIN, `select 1 from public.ops_alerts`)).rows.length === 1);
  await db.exec(`insert into backup.snapshots (label) values ('new')`);
  await db.query(`select public.ops_check()`);
  check('044: a solved problem is cleared', (await db.query(`select 1 from public.ops_alerts`)).rows.length === 0);
  await expectError('044: players cannot run the check', () => as('authenticated', P, `select public.ops_check()`));
}

// 045: achievements unlock by themselves ----------------------------------------------------
{
  for (const [tbl, trg] of UNLOCKS) await db.exec(`alter table public.${tbl} enable trigger ${trg}`);
  const N = '00000000-0000-0000-0000-000000004501';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${N}', '{"display_name":"Newcomer"}')`);
  const has = async (slug) => (await db.query(`select 1 from public.user_achievements u join public.achievements a on a.id = u.achievement_id where u.user_id = '${N}' and a.slug = '${slug}'`)).rows.length === 1;
  const coins = async () => (await db.query(`select coins_balance as c from public.wallets where user_id = '${N}'`)).rows[0].c;
  const reward = (await db.query(`select coins_reward as c from public.achievements where slug = 'first-steps'`)).rows[0].c;
  check('045: signing up earns the first achievement', (await has('first-steps')) && (await coins()) === reward);
  check('045: the player is told', (await as('authenticated', N, `select 1 from public.notifications where kind = 'gift'`)).rows.length === 1);
  await db.exec(`insert into public.user_streaks (user_id, current_streak, longest_streak) values ('${N}', 6, 6)`);
  check('045: six days are not enough', !(await has('streak-7')));
  await db.exec(`update public.user_streaks set current_streak = 7, longest_streak = 7 where user_id = '${N}'`);
  check('045: seven days in a row', await has('streak-7'));
  const paid = await coins();
  await db.exec(`update public.user_streaks set longest_streak = 8 where user_id = '${N}'`);
  check('045: paid once', (await coins()) === paid);
  for (let i = 0; i < 8; i++) await as('authenticated', N, `select public.record_mission_event('complete_draft')`);
  check('045: at most five drafts a day count', (await db.query(`select sum(drafts)::int as n from public.draft_days where user_id = '${N}'`)).rows[0].n === 5);
  check('045: not a draft master yet', !(await has('draft-master')));
  await db.exec(`insert into public.draft_days (user_id, day, drafts) select '${N}', current_date - g, 5 from generate_series(10, 13) g`);
  await as('authenticated', N, `select public.record_mission_event('complete_draft')`);
  check('045: 25 drafts', await has('draft-master'));
  // A real tournament row that finished: both rosters get the first, the winner gets the second.
  const m = (await db.query(`select m.id, m.tournament_id as t, m.participant_a as a, m.participant_b as b from public.tournament_matches m where m.participant_a is not null and m.participant_b is not null and not m.is_bye limit 1`)).rows[0];
  await db.exec(`set session_replication_role = replica; update public.tournament_registrations set roster = array['${N}']::uuid[] where id = '${m.a}'; update public.tournament_matches set status = 'ready', forfeit = true where id = '${m.id}'; update public.tournaments set status = 'in_progress' where id = '${m.t}'; set session_replication_role = origin;
    alter table public.tournament_matches disable trigger tournament_matches_direct_update_guard_trg`);
  await db.exec(`update public.tournament_matches set status = 'completed', winner_id = '${m.a}' where id = '${m.id}'`);
  check('045: a forfeit is not a played match', !(await has('first-tournament')));
  await db.exec(`update public.tournament_matches set status = 'ready' where id = '${m.id}'; update public.tournament_matches set status = 'completed', forfeit = false where id = '${m.id}'`);
  check('045: a played match counts', await has('first-tournament'));
  await db.exec(`update public.tournaments set status = 'completed', winner_registration_id = '${m.a}' where id = '${m.t}'`);
  check('045: the winner is a champion', await has('tournament-winner'));
  await db.exec(`alter table public.tournament_matches enable trigger tournament_matches_direct_update_guard_trg`);
  await expectError('045: players cannot unlock for themselves', () => as('authenticated', N, `select public._unlock_achievement('${N}', 'tournament-winner', 'x', false)`));
  await expectError('045: players cannot write draft counts', () => as('authenticated', N, `update public.draft_days set drafts = 5`));
  const num = (await db.query(`select player_number as n from public.profiles where id = '${N}'`)).rows[0].n;
  check('045: the public card carries the photo path', 'avatar_path' in (await as('anon', null, `select public.get_player_profile(${num}) as p`)).rows[0].p);
}

// 046: community hub ----------------------------------------------------------------------------
{
  const A = '00000000-0000-0000-0000-000000004601';
  const B = '00000000-0000-0000-0000-000000004602';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${A}', '{"display_name":"Artist"}'), ('${B}', '{"display_name":"Fan"}')`);
  const path = (u, n) => `${u}/post-${String(n).padStart(12, 'a')}.jpg`;
  const upload = (u, p) => as('authenticated', u, `insert into storage.objects (bucket_id, name) values ('community-media', '${p}')`);
  const submit = (u, p, body = 'هههه') => as('authenticated', u, `select public.submit_community_post('comic', '${body}', '${p}', 800, 600) as id`);
  const feed = async (role = 'anon', u = null) => (await as(role, u, `select * from public.get_community_feed()`)).rows;
  const review = (id, s, note = 'null', by = ADMIN) => as('authenticated', by, `select public.admin_review_community_post('${id}', '${s}', ${note})`);

  await expectError('046: no upload into another folder', () => upload(B, path(A, 1)));
  await expectError('046: a post needs its uploaded image', () => submit(A, path(A, 1)));
  await upload(A, path(A, 1));
  await expectError('046: nobody posts another player image', () => submit(B, path(A, 1)));
  await expectError('046: guests cannot post', () => as('anon', null, `select public.submit_community_post('comic', 'x', '${path(A, 1)}', 800, 600)`));
  await expectError('046: no direct insert', () => as('authenticated', A, `insert into public.community_posts (user_id, kind, image_path, image_width, image_height, status, published_at) values ('${A}', 'meme', '${path(A, 1)}', 100, 100, 'approved', now())`));
  const queueNotes = async () => (await db.query(`select count(*)::int as n from public.notifications where user_id = '${ADMIN}' and title->>'en' = 'Content is waiting for review'`)).rows[0].n;
  const id = (await submit(A, path(A, 1))).rows[0].id;
  await upload(A, path(A, 2));
  const id2 = (await submit(A, path(A, 2))).rows[0].id;
  check('046: admins are told once per queue', (await queueNotes()) === 1);
  check('046: pending posts are hidden', (await feed()).length === 0 && (await as('authenticated', B, `select 1 from public.community_posts`)).rows.length === 0);
  check('046: the author sees their own', (await as('authenticated', A, `select 1 from public.community_posts`)).rows.length === 2);
  await expectError('046: no likes before approval', () => as('authenticated', B, `select public.set_community_like('${id}', true)`));
  await expectError('046: players cannot approve', () => review(id, 'approved', 'null', A));
  await expectError('046: rejecting needs a reason', () => review(id2, 'rejected'));
  await review(id, 'approved');
  await review(id2, 'rejected', `'منقول'`);
  await expectError('046: a decision is final', () => review(id2, 'approved'));
  check('046: the author is told both times', (await as('authenticated', A, `select 1 from public.notifications where route = '/community'`)).rows.length === 2);
  check('046: only the approved post is public', (await feed()).length === 1);

  await as('authenticated', B, `select public.set_community_like('${id}', true)`);
  await as('authenticated', B, `select public.set_community_like('${id}', true)`);
  await as('authenticated', B, `select public.track_community(array['${id}']::uuid[], 'view')`);
  await as('authenticated', B, `select public.track_community(array['${id}']::uuid[], 'view')`);
  await as('authenticated', A, `select public.track_community(array['${id}']::uuid[], 'view')`);
  await as('authenticated', B, `select public.track_community(array['${id}']::uuid[], 'share')`);
  await expectError('046: likes are not faked as tracking', () => as('authenticated', B, `select public.track_community(array['${id}']::uuid[], 'like')`));
  await expectError('046: guests do not move counters', () => as('anon', null, `select public.track_community(array['${id}']::uuid[], 'view')`));
  await expectError('046: counters are closed', () => as('authenticated', B, `insert into public.community_interactions (post_id, kind, user_id) values ('${id}', 'like', '${A}')`));
  const comment = (await as('authenticated', B, `select public.add_community_comment('${id}', 'جامدة') as id`)).rows[0].id;
  await expectError('046: empty comments are refused', () => as('authenticated', B, `select public.add_community_comment('${id}', '   ')`));
  let p = (await feed('authenticated', B))[0];
  check('046: one like, view, share and comment', p.likes === 1 && p.views === 1 && p.shares === 1 && p.comments === 1 && p.liked === true && p.mine === false);
  check('046: guests read comments', (await as('anon', null, `select * from public.get_community_comments('${id}')`)).rows.length === 1);
  await expectError('046: only the writer deletes a comment', () => as('authenticated', A, `select public.delete_my_community_comment('${comment}')`));

  await as('authenticated', ADMIN, `select public.admin_set_community_role('${A}', 'creator')`);
  await expectError('046: players cannot give roles', () => as('authenticated', A, `select public.admin_set_community_role('${A}', 'staff')`));
  check('046: the badge shows', (await feed())[0].author_role === 'creator');

  await db.exec(`insert into public.user_blocks (blocker_id, blocked_id) values ('${A}', '${B}')`);
  check('046: a block hides posts and comments', (await feed('authenticated', B)).length === 0 && (await as('authenticated', A, `select * from public.get_community_comments('${id}')`)).rows.length === 0);
  await expectError('046: no comment through a block', () => as('authenticated', B, `select public.add_community_comment('${id}', 'x')`));
  await db.exec(`delete from public.user_blocks where blocker_id = '${A}'`);

  // Reports take content down.
  await as('authenticated', A, `select public.report_content('community_comment', '${comment}', 'harassment')`);
  await as('authenticated', B, `select public.report_content('community_post', '${id}', 'hate')`);
  const rep = async (t) => (await db.query(`select id, snapshot from public.content_reports where target_type = '${t}' and status = 'open'`)).rows[0];
  const rc = await rep('community_comment');
  check('046: the reported text is kept', rc.snapshot.note === 'جامدة');
  await as('authenticated', ADMIN, `select public.admin_resolve_report('${rc.id}', 'actioned', 'rude', true)`);
  check('046: the comment is gone', (await db.query(`select 1 from public.community_comments`)).rows.length === 0);
  await as('authenticated', ADMIN, `select public.admin_resolve_report('${(await rep('community_post')).id}', 'actioned', 'hate', true)`);
  check('046: the post is gone', (await feed()).length === 0);

  await upload(A, path(A, 3));
  await submit(A, path(A, 3));
  await upload(A, path(A, 4));
  await expectError('046: three posts a day', () => submit(A, path(A, 4)));
  for (let i = 5; i <= 10; i++) await upload(A, path(A, i));
  await expectError('046: ten uploads a day', () => upload(A, path(A, 11)));
  await expectError('046: only the author deletes a post', () => as('authenticated', B, `select public.delete_my_community_post('${id}')`));
  check('046: deleting returns the file', (await as('authenticated', A, `select public.delete_my_community_post('${id}') as p`)).rows[0].p === path(A, 1));
  await expectError('046: the account waits for its files', () => as('authenticated', A, `select public.delete_my_account('DELETE')`));
  await db.exec(`delete from storage.objects where bucket_id = 'community-media'`);

  // 056: general posts.
  const C = '00000000-0000-0000-0000-000000005601';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${C}', '{"display_name":"Writer"}')`);
  const say = (body, kind = 'post', u = C) => as('authenticated', u, `select public.submit_community_post('${kind}', '${body}', null, 800, 600) as id`);
  await expectError('056: an empty post is refused', () => say('  '));
  await expectError('056: an unknown kind is refused', () => say('hello', 'ad'));
  await expectError('056: 1000 characters at most', () => say('x'.repeat(1001)));
  const words = (await say('y'.repeat(900))).rows[0].id;
  await review(words, 'approved');
  const shown = (await feed()).find((r) => r.id === words);
  check('056: words without a picture are published', shown?.kind === 'post' && shown.image_path === null && shown.image_width === null);
  await expectError('056: only the author deletes it', () => as('authenticated', B, `select public.delete_my_community_post('${words}')`));
  check('056: deleting it returns no file', (await as('authenticated', C, `select public.delete_my_community_post('${words}') as p`)).rows[0].p === null && !(await feed()).some((r) => r.id === words));

  const live = (url, until = `now() + interval '2 hours'`) => as('authenticated', ADMIN, `insert into public.live_streams (creator_name, platform, stream_url, live_until) values ('Test channel', 'youtube', '${url}', ${until})`);
  await live('https://www.youtube.com/watch?v=abcdefghijk');
  await live('https://www.youtube.com/watch?v=abcdefghijl', `now() - interval '1 minute'`);
  await expectError('046: only known platforms', () => live('https://evil.example/youtube.com/x'));
  await expectError('046: no plain http', () => live('http://www.youtube.com/watch?v=abcdefghijk'));
  check('046: ended streams disappear', (await as('anon', null, `select 1 from public.live_streams`)).rows.length === 1 && (await as('authenticated', ADMIN, `select 1 from public.live_streams`)).rows.length === 2);
  await expectError('046: players cannot add streams', () => as('authenticated', B, `insert into public.live_streams (creator_name, platform, stream_url) values ('Me', 'youtube', 'https://www.youtube.com/x')`));
  await as('authenticated', ADMIN, `insert into public.youtube_guides (video_id, title, channel_name, hero_id, patch, is_active) values ('abcdefghijk', 'Guide one', 'Channel', 'layla', '2.2.23', true), ('abcdefghijl', 'Guide two', 'Channel', 'layla', null, false)`);
  check('046: hidden guides stay hidden', (await as('anon', null, `select 1 from public.youtube_guides`)).rows.length === 1);
  await expectError('046: a video id has 11 characters', () => as('authenticated', ADMIN, `insert into public.youtube_guides (video_id, title, channel_name) values ('javascript:', 'Guide', 'Channel')`));
  await expectError('046: players cannot add guides', () => as('authenticated', B, `insert into public.youtube_guides (video_id, title, channel_name) values ('abcdefghijm', 'Guide', 'Channel')`));
}

// 047: games arena --------------------------------------------------------------------------------
{
  const P = '00000000-0000-0000-0000-000000004701';
  const Q = '00000000-0000-0000-0000-000000004702';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${P}', '{"display_name":"Gamer"}'), ('${Q}', '{"display_name":"Rival"}')`);
  const slugs = Array.from({ length: 16 }, (_, i) => `hero-${String.fromCharCode(97 + i)}`);
  await db.exec(`delete from public.official_hero_stats; delete from public.official_heroes;
    insert into public.official_heroes (official_id, slug, name, roles) values ${slugs.map((s, i) => `(${9000 + i}, '${s}', '${s}', '{${i % 2 ? 'mage' : 'tank'}}')`).join(',')}`);
  const m = (i, d) => ({ slug: slugs[i % 16], delta: d, winRate: 0.5, officialId: 9000 + (i % 16) });
  for (let i = 0; i < 16; i++)
    await db.query(`insert into public.official_hero_stats (slug, bigrank, window_days, win_rate, pick_rate, ban_rate, counters_top, counters_bottom) values ($1, 101, 7, 0.5, 0.01, 0.01, $2, $3)`,
      [slugs[i], JSON.stringify([m(i + 1, 0.03), m(i + 2, 0.02), m(i + 3, 0.01)]), JSON.stringify([m(i + 4, -0.03), m(i + 5, -0.02)])]);
  const start = async (g, u = P) => (await as('authenticated', u, `select public.start_arcade_round('${g}') as r`)).rows[0].r;
  const finish = async (id, res, u = P) => (await as('authenticated', u, `select public.finish_arcade_round('${id}', '${JSON.stringify(res)}') as r`)).rows[0].r;
  const age = (id, s) => db.exec(`update public.arcade_rounds set started_at = now() - interval '${s} seconds' where id = '${id}'`);
  const status = async (u = P) => (await as(u ? 'authenticated' : 'anon', u, `select public.arcade_status() as s`)).rows[0].s;
  const wallet = async (u = P) => (await db.query(`select coins_balance as c, xp_balance as x from public.wallets where user_id = '${u}'`)).rows[0];
  const w0 = await wallet();

  await expectError('047: guests cannot start a paid round', () => as('anon', null, `select public.start_arcade_round('shadow')`));
  check('047: guests see the games', (await status(null)).games.length === 6 && (await status(null)).rounds === 0);
  const s1 = await start('shadow');
  const qs = s1.payload.questions;
  check('047: shadow questions have four different options with the answer', qs.length === 13 && qs.every((q) => new Set(q.options).size === 4 && q.options.includes(q.answer)));
  const right = (r, n = 10) => ({ answers: r.payload.questions.slice(0, 10).map((q, i) => ({ i, a: i < n ? q.answer : null })) });
  await expectError('047: an instant round is refused', () => finish(s1.id, right(s1)));
  await age(s1.id, 60);
  await expectError('047: nobody finishes another player round', () => finish(s1.id, right(s1), Q));
  const r1 = await finish(s1.id, right(s1, 6));
  check('047: six of ten pays 60%', r1.score === 60 && r1.coins === 30 && r1.xp === 24);
  await expectError('047: a round pays once', () => finish(s1.id, right(s1)));
  const s2 = await start('shadow'); await age(s2.id, 60);
  const r2 = await finish(s2.id, { answers: [...right(s2).answers.slice(0, 5), ...right(s2).answers.slice(0, 5)] });
  check('047: repeating an answer does not count twice, and the day has a limit', r2.score === 50 && r2.coins === 20 && r2.xp === 16);
  const c1 = await start('counter');
  check('047: counter answers come from official numbers', c1.payload.questions.every((q) => q.options.length === 3 && [4, 5].includes((slugs.indexOf(q.answer) - slugs.indexOf(q.hero) + 16) % 16) && Number(q.delta) > 0));
  await age(c1.id, 700);
  await expectError('047: an old round expires', () => finish(c1.id, right(c1)));
  const w1 = await wallet();
  check('047: the wallet has exactly the prizes', w1.c - w0.c === 50 && w1.x - w0.x === 40);

  const re = await start('reaction');
  await expectError('047: taps cannot beat the waits', () => finish(re.id, { times: [250, 250, 250, 250, 250] }));
  await age(re.id, 40);
  await expectError('047: inhuman taps are refused', () => finish(re.id, { times: [101, 101, 101, 101, 101] }));
  await expectError('047: malformed taps are refused', () => finish(re.id, { times: ['x', 1, 2, 3, 4] }));
  const rr = await finish(re.id, { times: [240, 250, 260, 250, 250] });
  check('047: a fast hand gets the full prize', rr.time_ms === 250 && rr.coins === 80);
  const me = await start('memory');
  await expectError('047: memory needs time', () => finish(me.id, { moves: 8 }));
  await age(me.id, 50);
  check('047: memory uses the server clock', (await finish(me.id, { moves: 14 })).score === 80);
  const board = (await as('anon', null, `select * from public.get_arcade_leaderboard('reaction')`)).rows;
  check('047: the board shows the best time', board.length === 1 && board[0].time_ms === 250);

  await expectError('047: four rounds do not open the chest', () => as('authenticated', P, `select public.open_daily_chest()`));
  const s3 = await start('shadow'); await age(s3.id, 60);
  await expectError('047: garbage answers', () => finish(s3.id, { answers: 'x' }));
  check('047: practice after the limit pays nothing', (await finish(s3.id, right(s3))).coins === 0);
  const beforeChest = await wallet();
  const chest = (await as('authenticated', P, `select public.open_daily_chest() as p`)).rows[0].p;
  check('047: the chest pays what it says', chest.kind === 'piece' ? Boolean(chest.slug) : (await wallet()).c - beforeChest.c === chest.amount && chest.amount >= 40 && chest.amount <= 80);
  await expectError('047: one chest a day', () => as('authenticated', P, `select public.open_daily_chest()`));

  await db.exec(`insert into public.user_streaks (user_id, current_streak, longest_streak, last_check_in) values ('${Q}', 7, 7, current_date)`);
  check('047: seven days give 20% more XP', (await status(Q)).xp_bonus === 20);
  const b = await start('shadow', Q); await age(b.id, 60);
  check('047: the bonus is paid on top', (await finish(b.id, right(b), Q)).bonus_xp === 8);
  await db.exec(`update public.arcade_wheel set weight = 1; update public.arcade_wheel set weight = 1000 where slot = 5`);
  let spin, day = 0;
  do {
    await db.exec(`update public.arcade_daily set day = day - 1 where user_id = '${Q}'`);
    spin = (await as('authenticated', Q, `select public.spin_daily_wheel() as r`)).rows[0].r;
  } while (spin.slot !== 5 && day++ < 5);
  check('047: a piece from the wheel is a Coins item and is owned', spin.prize.kind === 'piece' && (await db.query(`select 1 from public.user_cosmetics u join public.cosmetic_items c on c.id = u.cosmetic_id where u.user_id = '${Q}' and c.slug = '${spin.prize.slug}' and c.price_coins is not null and u.source = 'reward'`)).rows.length === 1);
  await expectError('047: one spin a day', () => as('authenticated', Q, `select public.spin_daily_wheel()`));
  await db.exec(`update public.arcade_daily set day = day - 7 where user_id = '${Q}'; insert into public.user_cosmetics (user_id, cosmetic_id, source) select '${Q}', id, 'grant' from public.cosmetic_items on conflict do nothing; update public.arcade_wheel set weight = 1000`);
  check('047: owning everything turns a piece into Coins', (await db.query(`select public._arcade_pay_daily('${Q}', 'chest', '{"kind":"piece","amount":0}') as p`)).rows[0].p.amount === 150);

  const itemSeed = JSON.parse(readFileSync(new URL('../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')).items;
  const ourTexts = new Set(JSON.parse(readFileSync(new URL('../../packages/shared/seed/item-passives.json', import.meta.url), 'utf8')).items.map((x) => x.id));
  const withText = new Set(itemSeed.filter((x) => x.passive && (x.passive.description || ourTexts.has(x.id))).map((x) => x.id));
  const sk = await start('skill');
  check('053: a skill belongs to the answer', sk.payload.questions.length === 13 && sk.payload.questions.every((q) => q.skill.startsWith(`${q.answer}-`) && new Set(q.options).size === 4 && q.options.includes(q.answer)));
  await age(sk.id, 60);
  const skr = await finish(sk.id, right(sk));
  check('053: ten right skills pay the full prize', skr.score === 100 && skr.coins === 30 && skr.xp === 30);
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    const it = await start('item');
    if (!it.payload.questions.every((q) => q.item === q.answer && new Set(q.options).size === 4 && q.options.includes(q.answer) && withText.has(q.item))) seen.add('bad');
    it.payload.questions.forEach((q) => q.options.forEach((o) => withText.has(o) || seen.add('bad')));
  }
  check('053: every item asked about has a text in the app', !seen.has('bad'));
  await expectError('047: players cannot write rounds', () => as('authenticated', P, `insert into public.arcade_rounds (user_id, game, payload) values ('${P}', 'shadow', '{}')`));
  await expectError('047: players cannot grant themselves a piece', () => as('authenticated', P, `select public._arcade_piece('${P}')`));
  await as('authenticated', P, `update public.arcade_games set coins_per_day = 1000`);
  check('047: players cannot raise the prizes', (await db.query(`select max(coins_per_day) as m from public.arcade_games`)).rows[0].m === 80);
  await expectError('047: arena numbers are for admins', () => as('authenticated', P, `select public.admin_arcade_stats()`));
  await as('authenticated', ADMIN, `update public.arcade_games set is_active = false where slug = 'memory'`);
  await expectError('047: a closed game does not start', () => start('memory'));
  check('047: the admin page has numbers', (await as('authenticated', ADMIN, `select public.admin_arcade_stats() as s`)).rows[0].s.games.shadow.rounds === 4);
}

// 048: the coach ----------------------------------------------------------------------------------
{
  const P = '00000000-0000-0000-0000-000000004801';
  const Q = '00000000-0000-0000-0000-000000004802';
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${P}', '{"display_name":"Student"}'), ('${Q}', '{"display_name":"Watcher"}');
    insert into public.official_heroes (official_id, slug, name, roles) values (9801, 'chou', 'Chou', '{fighter}'), (9802, 'layla', 'Layla', '{marksman}'), (9803, 'brand-new', 'Brand New', '{marksman}') on conflict do nothing`);
  const seed = (f) => JSON.parse(readFileSync(new URL(`../../packages/shared/seed/${f}`, import.meta.url), 'utf8'));
  const maps = seed('coach-scenarios.json').scenarios;
  const questions = seed('coach-questions.json').questions;
  const rows = (await db.query(`select key, hero_slug, focus, grades from public.coach_items`)).rows;
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const same = (key, x) => { const r = byKey.get(key); return r && r.focus === x.focus && r.hero_slug === (x.heroId ?? null) && x.options.every((o) => r.grades[o.key] === o.grade); };
  // Fails after editing the JSON: add a migration with the output of `npm run coach:sql`.
  check('048: the server grades match the app data', rows.length >= maps.length + questions.length && maps.every((m) => same(`map:${m.id}`, m)) && questions.every((q) => same(`q:${q.id}`, q)));

  const pick = (x, grade) => x.options.find((o) => o.grade === grade).key;
  const decide = async (id, c, u = P) => (await as('authenticated', u, `select public.submit_coach_decision('${id}', '${c}') as r`)).rows[0].r;
  const test = async (hero, answers, u = P) => (await as('authenticated', u, `select public.submit_hero_test('${hero}', '${JSON.stringify(answers)}') as r`)).rows[0].r;
  const wallet = async () => (await db.query(`select coins_balance as c, xp_balance as x from public.wallets where user_id = '${P}'`)).rows[0];
  const w0 = await wallet();
  await expectError('048: guests save nothing', () => as('anon', null, `select public.submit_coach_decision('lord-started', 'a')`));
  await expectError('048: unknown situation', () => decide('nope', 'a'));
  await expectError('048: unknown choice', () => decide(maps[0].id, 'z'));
  const first = await decide(maps[0].id, pick(maps[0], 100));
  check('048: the right decision pays once', first.coins === 5 && first.xp === 15 && (await decide(maps[0].id, pick(maps[0], 100))).coins === 0);
  check('048: a mistake pays nothing', (await decide(maps[1].id, pick(maps[1], 0))).xp === 0);
  const later = await decide(maps[1].id, pick(maps[1], 100));
  check('048: finding it later pays half of the XP', later.coins === 0 && later.xp === 7);
  for (const m of maps.slice(2, 5)) await decide(m.id, pick(m, 100));
  const sixth = await decide(maps[5].id, pick(maps[5], 100));
  check('048: five paid situations a day', sixth.grade === 100 && sixth.coins === 0 && sixth.xp === 0);
  const w1 = await wallet();
  check('048: the wallet has exactly the prizes', w1.c - w0.c === 20 && w1.x - w0.x === 67);

  const own = questions.filter((q) => q.heroId === 'chou');
  const role = questions.filter((q) => q.role === 'marksman');
  const map = maps.find((m) => m.roles.includes('fighter'));
  const sheet = (qs, m, wrong = 0) => Object.fromEntries([...qs.map((q, i) => [`q:${q.id}`, pick(q, i < wrong ? 0 : 100)]), [`map:${m.id}`, pick(m, 100)]]);
  await expectError('048: a hero is tested on his own questions', () => test('chou', sheet(role, map)));
  await expectError('048: another hero\'s questions do not count', () => test('layla', sheet(own, map)));
  await expectError('048: a test has five answers', () => test('chou', sheet(own.slice(0, 3), map)));
  await expectError('048: garbage answers', () => test('chou', 'x'));
  const t1 = await test('chou', sheet(own, map, 2));
  check('048: three of five is intermediate, and the weak points are named', t1.score === 60 && t1.level === 'intermediate' && t1.weak.length > 0 && t1.coins === 10 && t1.xp === 30);
  await expectError('048: one counted test a day', () => test('chou', sheet(own, map)));
  await db.exec(`update public.hero_assessments set taken_on = taken_on - 1, paid_on = paid_on - 1 where user_id = '${P}'`);
  const t2 = await test('chou', sheet(own, map));
  check('048: two levels up pay twice the XP', t2.level === 'master' && t2.xp === 60 && t2.weak.length === 0);
  await db.exec(`update public.hero_assessments set taken_on = taken_on - 1 where user_id = '${P}'`);
  check('048: a bad day keeps the best level', (await test('chou', sheet(own, map, 4))).level === 'beginner' && (await db.query(`select level from public.hero_assessments where user_id = '${P}'`)).rows[0].level === 'master');
  await expectError('053: a hero with questions of his own is not tested by role alone', () => test('layla', sheet(role, map)));
  check('053: two questions of his own and two of his role make a test', (await test('layla', sheet([...questions.filter((q) => q.heroId === 'layla'), ...role.slice(0, 2)], map))).level === 'master');
  check('048: a new hero without questions is tested by role', (await test('brand-new', sheet(role, map), Q)).level === 'master');

  const number = (await db.query(`select player_number as n from public.profiles where id = '${P}'`)).rows[0].n;
  const levels = async (u) => (await as(u ? 'authenticated' : 'anon', u, `select * from public.get_player_hero_levels(${number})`)).rows;
  check('048: levels show on the public card', (await levels(null)).length === 2);
  await db.exec(`update public.profiles set profile_visibility = 'private' where id = '${P}'`);
  check('048: a private profile hides them from others only', (await levels(Q)).length === 0 && (await levels(P)).length === 2);
  check('048: players read only their own results', (await as('authenticated', Q, `select * from public.hero_assessments where user_id = '${P}'`)).rows.length === 0 && (await as('authenticated', Q, `select * from public.coach_progress`)).rows.length === 0);
  check('048: players cannot read the grades', (await as('authenticated', P, `select * from public.coach_items`)).rows.length === 0);
  await expectError('048: players cannot write a level', () => as('authenticated', P, `update public.hero_assessments set level = 'master'`));
  await as('authenticated', P, `update public.coach_rewards set coins = 200`);
  check('048: players cannot raise the prizes', (await db.query(`select max(coins) as m from public.coach_rewards`)).rows[0].m === 10);
  await expectError('048: coach numbers are for admins', () => as('authenticated', P, `select public.admin_coach_stats()`));
  check('048: the admin page has numbers', (await as('authenticated', ADMIN, `select public.admin_coach_stats() as s`)).rows[0].s.tests === 3);
}

// 050: the shadow warrior ---------------------------------------------------------------------------
{
  const P = '00000000-0000-0000-0000-000000005001';
  const Q = '00000000-0000-0000-0000-000000005002';
  await db.exec(readFileSync(new URL('../seed/cosmetics.sql', import.meta.url), 'utf8'));
  await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${P}', '{"display_name":"Warrior"}'), ('${Q}', '{"display_name":"Visitor"}')`);
  const id = async (slug) => (await db.query(`select id from public.cosmetic_items where slug = '${slug}'`)).rows[0].id;
  const claim = async (slug, u = P) => (await as('authenticated', u, `select * from public.claim_cosmetic('${await id(slug)}')`)).rows[0];
  await expectError('050: guests claim nothing', async () => as('anon', null, `select public.claim_cosmetic('${await id('helmet-common')}')`));
  check('050: a new player takes his first item', (await claim('helmet-common')).source === 'reward');
  await expectError('050: an item is taken once', () => claim('helmet-common'));
  await expectError('050: a locked item stays locked', () => claim('helmet-sssr'));
  await expectError('050: an item with a price cannot be claimed', () => claim('weapon-mythic'));
  await db.exec(`insert into public.wallets (user_id, xp_balance) values ('${P}', 25000) on conflict (user_id) do update set xp_balance = 25000`);
  const progress = (await as('authenticated', P, `select public.get_unlock_progress() as p`)).rows[0].p;
  check('050: progress is the player\'s own', progress.level === 51 && progress.missions === 0 && progress.streak === 0);
  check('050: reaching the level opens it', (await claim('helmet-sssr')).cosmetic_type === 'helmet');
  await expectError('050: missions are counted on the server', () => claim('wings-common'));
  await db.exec(`insert into public.user_streaks (user_id, current_streak, longest_streak) values ('${P}', 0, 5) on conflict (user_id) do update set longest_streak = 5`);
  check('050: the longest streak counts, not today\'s', (await claim('aura-rare')).source === 'reward');
  await as('authenticated', P, `select public.equip_cosmetic('${await id('helmet-common')}')`);
  await as('authenticated', P, `select public.equip_cosmetic('${await id('helmet-sssr')}')`);
  await as('authenticated', P, `select public.equip_cosmetic('${await id('aura-rare')}')`);
  const number = (await db.query(`select player_number as n from public.profiles where id = '${P}'`)).rows[0].n;
  const worn = async (u) => (await as(u ? 'authenticated' : 'anon', u, `select * from public.get_player_loadout(${number})`)).rows.length;
  check('050: one item per slot, shown on the public card', (await worn(null)) === 2);
  await db.exec(`update public.profiles set profile_visibility = 'private' where id = '${P}'`);
  check('050: a private profile hides it from others only', (await worn(Q)) === 0 && (await worn(P)) === 2);
  await expectError('050: free or priced, never both', () => db.exec(`update public.cosmetic_items set price_coins = 5 where slug = 'helmet-common'`));
  await expectError('050: the requirement must be valid', () => db.exec(`update public.cosmetic_items set unlock = '{"kind":"luck","value":1}' where slug = 'helmet-common'`));
  await expectError('050: players do not write ownership', () => as('authenticated', P, `insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type, source) select '${P}', id, type, 'reward' from public.cosmetic_items where slug = 'aura-sssr'`));
  await expectError('052: a skin needs enough Coins', async () => as('authenticated', P, `select public.purchase_cosmetic_with_coins('${await id('skin-neon')}', 'skin-try-0001')`));
  await db.exec(`update public.wallets set coins_balance = 5000 where user_id = '${P}'`);
  await as('authenticated', P, `select public.purchase_cosmetic_with_coins('${await id('skin-neon')}', 'skin-buy-0001')`);
  check('052: a skin is bought with earned Coins at the server price', (await db.query(`select coins_balance as c from public.wallets where user_id = '${P}'`)).rows[0].c === 3200
    && (await db.query(`select count(*)::int as n from public.user_cosmetics where user_id = '${P}' and cosmetic_type = 'skin'`)).rows[0].n === 1);
  check('052: all twenty pieces are in the shop', (await db.query(`select count(*)::int as n from public.cosmetic_items where sort_order >= 200 and price_coins > 0 and slug ~ '^(skin|wave1)-' and sort_order < 250`)).rows[0].n === 20);
  const wave2 = (await db.query(`select type::text as type, count(*)::int as n from public.cosmetic_items where sort_order >= 200 and price_coins > 0 and slug ~ '^(skin|wave[12])-' group by type`)).rows;
  check('054: ten skins, frames, nameplates and badges', wave2.length === 4 && wave2.every((r) => r.n === 10));
  check('054: every skin says whose it is', (await db.query(`select count(*)::int as n from public.cosmetic_items where type = 'skin' and preview_config_json->>'gender' in ('male', 'female')`)).rows[0].n === 10);
}

// =====================================================================================
// MOBA PRO 057: applying to a team and inviting a player from a post
// =====================================================================================
{
  const u = (n) => `00000000-0000-4000-8057-0000000000${String(n).padStart(2, '0')}`;
  const [CAP, A, B, C, NEW, CAP2] = [1, 2, 3, 4, 5, 6].map(u);
  for (const [i, id] of [CAP, A, B, C, NEW, CAP2].entries()) {
    await db.exec(`insert into auth.users (id, raw_user_meta_data) values ('${id}', '{"display_name":"Squad ${i}"}')`);
    if (id !== NEW) await db.exec(`alter table public.player_verifications disable trigger user;
      insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url, status, reviewed_by, reviewed_at, verified_at, expires_at)
        values ('${id}', '5700${10 + i}', '57${10 + i}', ${1000 * (i + 1)}, '${id}/a.jpg', 'approved', '${ADMIN}', now(), now(), now() + interval '90 days');
      alter table public.player_verifications enable trigger user;`);
  }
  const one = async (who, sql) => (await as('authenticated', who, sql)).rows[0];
  const team = (await one(CAP, `select * from public.create_team('Squad Five', 'SQ5')`)).id;
  const team2 = (await one(CAP2, `select * from public.create_team('Squad Six', 'SQ6')`)).id;
  const post = async (who, t = null, min = 0) => (await one(who, `insert into public.lfg_posts (user_id, kind, team_id, roles, rank, server_id, total_matches, min_total_matches)
    values ('${who}', '${t ? 'team_looking_for_player' : 'player_looking_for_team'}', ${t ? `'${t}'` : 'null'}, '{tank}', 'epic', '1', 1, ${min}) returning id`)).id;
  const send = (who, p, t = null, m = null) => one(who, `select public.send_lfg_request('${p}', ${t ? `'${t}'` : 'null'}, ${m ? `'${m}'` : 'null'}) as id`).then((r) => r.id);
  const answer = (who, id, yes) => as('authenticated', who, `select public.answer_lfg_request('${id}', ${yes})`);
  const mine = async (who) => (await as('authenticated', who, `select * from public.my_lfg_requests()`)).rows;
  const notes = async (who) => (await db.query(`select title->>'en' as t from public.notifications where user_id = '${who}' order by created_at`)).rows.map((r) => r.t);
  const inTeam = async (t, who) => (await db.query(`select 1 from public.team_members where team_id = '${t}' and user_id = '${who}'`)).rows.length === 1;

  const p1 = await post(CAP, team, 1500);
  check('057: a post lives two days', (await db.query(`select expires_at between now() + interval '47 hours' and now() + interval '49 hours' as ok from public.lfg_posts where id = '${p1}'`)).rows[0].ok);
  await as('authenticated', CAP, `update public.lfg_posts set expires_at = now() + interval '30 days' where id = '${p1}'`);
  check('057: and cannot be stretched by hand', (await db.query(`select expires_at < now() + interval '49 hours' as ok from public.lfg_posts where id = '${p1}'`)).rows[0].ok);
  await expectError('057: guests cannot apply', () => as('anon', null, `select public.send_lfg_request('${p1}')`));
  await expectError('057: unverified players cannot apply', () => send(NEW, p1));
  await expectError('057: the captain cannot apply to his own post', () => send(CAP, p1));
  await expectError('057: requests are not written directly', () => as('authenticated', A, `insert into public.lfg_requests (post_id, team_id, player_id, from_user, to_user) values ('${p1}', '${team}', '${A}', '${A}', '${CAP}')`));
  const ra = await send(A, p1, null, 'online at 9');
  const rb = await send(B, p1);
  await expectError('057: one request per post', () => send(A, p1));
  check('057: the captain is told', (await notes(CAP)).filter((t) => t === 'A player wants to join your team').length === 2);
  const row = (await mine(CAP)).find((r) => r.id === ra);
  check('057: he sees who it is, without the game ID yet', row.incoming && !row.joins_me && row.other_name === 'Squad 1' && row.other_matches === 2000 && row.message === 'online at 9' && row.other_game_id === null);
  check('057: others see no requests', (await mine(C)).length === 0 && (await as('authenticated', C, `select id from public.lfg_requests`)).rows.length === 0);
  await expectError('057: a player cannot accept himself', () => answer(A, ra, true));
  await expectError('057: a stranger cannot answer', () => answer(C, ra, true));
  await answer(CAP, ra, true);
  check('057: accepting puts the player in the team', await inTeam(team, A) && !(await inTeam(team, B)));
  check('057: both now see the game ID and server', (await mine(CAP)).find((r) => r.id === ra).other_game_id === '570011' && (await mine(A))[0].other_server_id === '5710');
  check('057: the post closes and the other player is told', (await mine(B))[0].status === 'closed' && (await notes(B)).includes('The post is closed')
    && (await as('authenticated', C, `select id from public.lfg_posts where id = '${p1}'`)).rows.length === 0);
  await expectError('057: a closed request cannot be accepted', () => answer(CAP, rb, true));

  const strict = await post(CAP, team, 100000);
  await expectError('057: the minimum of matches is checked on the server', () => send(B, strict));
  await as('authenticated', CAP, `update public.lfg_posts set deleted_at = now() where id = '${strict}'`);

  const p2 = await post(C);
  await expectError('057: only a captain invites', () => send(B, p2, team));
  await expectError('057: an invite needs a team', () => send(CAP, p2));
  const inv = await send(CAP, p2, team);
  const inv2 = await send(CAP2, p2, team2);
  check('057: the player is invited', (await notes(C)).includes('You are invited to a team') && (await mine(C)).every((r) => r.incoming && r.joins_me));
  await answer(C, inv2, false);
  await expectError('057: a declined invite is not sent again', () => send(CAP2, p2, team2));
  await db.exec(`update public.lfg_posts set expires_at = now() - interval '1 hour' where id = '${p2}'`);
  await expectError('057: an ended post takes no yes', () => answer(C, inv, true));
  await expectError('057: only the owner renews', () => as('authenticated', B, `select public.renew_lfg_post('${p2}')`));
  await as('authenticated', C, `select public.renew_lfg_post('${p2}')`);
  await db.exec(`update public.teams set max_members = 5 where id = '${team}'; insert into public.team_members (team_id, user_id) select '${team}', id from auth.users where id in ('${NEW}', '${ADMIN}', '${USER}')`);
  await expectError('057: a full team takes nobody', () => answer(C, inv, true));
  await db.exec(`delete from public.team_members where team_id = '${team}' and user_id in ('${NEW}', '${ADMIN}', '${USER}')`);
  await answer(C, inv, true);
  check('057: an accepted invite puts the player in the captain\'s team', await inTeam(team, C) && !(await inTeam(team2, C)));

  const p3 = await post(CAP2, team2);
  const w = await send(B, p3);
  await as('authenticated', B, `select public.withdraw_lfg_request('${w}')`);
  check('057: a withdrawn request leaves both lists', (await mine(B)).every((r) => r.id !== w) && (await mine(CAP2)).every((r) => r.id !== w));
  const again = await send(B, p3);
  const num = (await db.query(`select player_number as n from public.profiles where id = '${B}'`)).rows[0].n;
  await as('authenticated', CAP2, `select public.set_block(${num}, true)`);
  check('057: a block ends the open request', (await db.query(`select status from public.lfg_requests where id = '${again}'`)).rows[0].status === 'closed');
  await expectError('057: and a blocked player cannot apply', () => send(B, p3));
  await db.exec(`delete from public.user_blocks where blocker_id = '${CAP2}'`);
  await db.exec(`alter table public.profiles disable trigger user; update public.profiles set suspended_at = now() where id = '${A}'; alter table public.profiles enable trigger user;`);
  await expectError('057: a suspended player cannot apply', () => send(A, p3));
}

// =====================================================================================
// MOBA PRO 058: two accounts per phone
// =====================================================================================
{
  const u = (n) => `00000000-0000-4000-8058-00000000000${n}`;
  const [A, B, C] = [1, 2, 3].map(u);
  for (const id of [A, B, C]) await db.exec(`insert into auth.users (id) values ('${id}')`);
  const phone = 'a'.repeat(64);
  const other = 'b'.repeat(64);
  const claim = async (who, d = phone) => (await as('authenticated', who, `select public.claim_device('${d}') as r`)).rows[0].r;
  const room = async (d = phone) => (await as('anon', null, `select public.device_has_room('${d}') as r`)).rows[0].r;
  check('058: the first two accounts keep the phone', (await claim(A)) === 'ok' && (await room()) && (await claim(B)) === 'ok' && !(await room()));
  check('058: a third is refused there, and works elsewhere', (await claim(C)) === 'full' && (await claim(C, other)) === 'ok');
  check('058: the first two always come back', (await claim(A)) === 'ok' && (await claim(B)) === 'ok');
  check('058: admins are not counted', (await claim(ADMIN)) === 'ok' && (await db.query(`select 1 from public.device_accounts where user_id = '${ADMIN}'`)).rows.length === 0);
  await expectError('058: guests cannot take a place', () => as('anon', null, `select public.claim_device('${phone}')`));
  await expectError('058: only a hash is accepted', () => claim(C, 'my-phone'));
  await expectError('058: players do not write places', () => as('authenticated', C, `insert into public.device_accounts (device_hash, user_id) values ('${phone}', '${C}')`));
  check('058: players do not see phones', (await as('authenticated', A, 'select * from public.device_accounts')).rows.length === 0);
  await db.exec(`select set_config('mobapro.account_deletion', 'on', false); delete from auth.users where id = '${B}'; select set_config('mobapro.account_deletion', '', false)`);
  check('058: a deleted account frees its place', (await room()) && (await claim(C)) === 'ok');
}

// =====================================================================================
// MOBA PRO 059: moving frames, the team's own frame, and several gifts at once
// =====================================================================================
{
  const P = '00000000-0000-4000-8059-000000000001';
  const E = '00000000-0000-4000-8059-000000000002';
  await db.exec(`insert into auth.users (id) values ('${P}'), ('${E}'); insert into public.admin_roles (user_id, role) values ('${E}', 'content_editor')`);
  const id = async (slug) => (await db.query(`select id from public.cosmetic_items where slug = '${slug}'`)).rows[0].id;
  const [ice, team, dragon, plate] = [await id('border-queen-of-ice'), await id('border-admin'), await id('wave1-border-dragon'), await id('wave2-plate-void')];
  const give = async (who, to, ids) => (await as('authenticated', who, `select public.admin_grant_cosmetics('${to}', array[${ids.map((i) => `'${i}'`).join(',')}]::uuid[], 'Gift test') as r`)).rows[0].r;
  const has = async (who) => (await db.query(`select cosmetic_id from public.user_cosmetics where user_id = '${who}'`)).rows.map((r) => r.cosmetic_id);
  check('059: several gifts in one call, each once', (await give(ADMIN, P, [ice, dragon, ice])).length === 2 && (await has(P)).length === 2);
  check('059: what he has is not given again', (await give(ADMIN, P, [ice, dragon])).length === 0);
  check('059: each gift is in the log', (await db.query(`select count(*)::int as n from public.audit_logs where table_name = 'user_cosmetics' and record_id = '${P}'`)).rows[0].n === 2);
  await expectError('059: an empty choice is refused', () => as('authenticated', ADMIN, `select public.admin_grant_cosmetics('${P}', '{}'::uuid[], 'Gift test')`));
  await expectError('059: editors do not give gifts', () => give(E, P, [plate]));
  await expectError('059: players do not give gifts', () => give(P, P, [plate]));
  await expectError('059: the ADMIN frame is refused to a player', () => give(ADMIN, P, [plate, team]));
  check('059: and then nothing of that call is given', !(await has(P)).includes(plate));
  check('059: a team member gets it and wears it', (await give(ADMIN, E, [team])).length === 1 && (await as('authenticated', E, `select * from public.equip_cosmetic('${team}')`)).rows[0].is_equipped === true);
  await db.exec(`delete from public.admin_roles where user_id = '${E}'`);
  check('059: it goes with the role', !(await has(E)).includes(team));
}

// =====================================================================================
// MOBA PRO 061: match videos, read by AI and reviewed by the team
// =====================================================================================
{
  const A = '00000000-0000-4000-8061-000000000001';
  await db.exec(`insert into auth.users (id) values ('${A}')`);
  const add = (who, v = 'abcdefghijk', from = 60, game = 480, end = 1900, src = 'null') =>
    as('authenticated', who, `select public.admin_add_match_analysis('${v}', 'Final game 7', ${from}, ${game}, ${end}, ${src}) as id`);
  const id = (await add(ADMIN)).rows[0].id;
  const state = async () => (await db.query(`select * from public.match_analyses where id = '${id}'`)).rows[0];
  check('061: an admin adds a game, and it waits', (await state()).status === 'queued' && (await state()).created_by === ADMIN);
  await expectError('061: players do not add games', () => add(A, 'bbbbbbbbbbb'));
  await expectError('061: the same game is not read twice', () => add(ADMIN));
  await expectError('061: a game longer than an hour is refused', () => add(ADMIN, 'ccccccccccc', 0, 60, 4000));
  await expectError('061: times go forward', () => add(ADMIN, 'ccccccccccc', 500, 400, 900));
  await expectError('061: only a video id is accepted', () => add(ADMIN, 'https://a.b'));
  await expectError('061: the source is a web address', () => add(ADMIN, 'ccccccccccc', 60, 480, 1900, `'javascript:1'`));
  check('061: players see nothing', (await as('authenticated', A, 'select id from public.match_analyses')).rows.length === 0);
  await expectError('061: guests see nothing', () => as('anon', null, 'select id from public.match_analyses'));
  check('061: an admin reads it', (await as('authenticated', ADMIN, 'select id, status from public.match_analyses')).rows.length === 1);
  await expectError('061: the secret is not readable', () => as('authenticated', ADMIN, 'select token from public.match_analyses'));
  await expectError('061: an admin does not write past the review', () => as('authenticated', ADMIN, `update public.match_analyses set status = 'approved'`));
  await expectError('061: nobody calls the worker', () => as('authenticated', ADMIN, 'select public.match_analysis_tick()'));
  const review = (who, ok, draft = 'null') => as('authenticated', who, `select public.admin_review_match_analysis('${id}', ${ok}, 'Checked', ${draft})`);
  await expectError('061: an unread game is not approved', () => review(ADMIN, true));
  await db.exec(`update public.match_analyses set status = 'review', draft = '{"a":1}' where id = '${id}'`);
  await expectError('061: players do not review', () => review(A, true));
  await review(ADMIN, true, `'{"fixed":true}'`);
  check('061: the approval keeps the corrected draft', (await state()).status === 'approved' && (await state()).draft.fixed === true && (await state()).reviewed_by === ADMIN);
  await expectError('061: an approved game is not read again by mistake', () => as('authenticated', ADMIN, `select public.admin_retry_match_analysis('${id}')`));
  await review(ADMIN, false);
  await as('authenticated', ADMIN, `select public.admin_retry_match_analysis('${id}')`);
  check('061: a refused game can be read again', (await state()).status === 'queued' && (await state()).draft === null);
  await db.exec(`update public.match_analyses set called_at = now() - interval '1 minute', updated_at = now() - interval '4 hours'`);
  await db.exec('select public.match_analysis_tick()');
  check('061: a stuck game fails', (await state()).status === 'failed');
  await as('authenticated', ADMIN, `select public.admin_delete_match_analysis('${id}')`);
  check('061: a deleted game can be added again', Boolean((await add(ADMIN, 'abcdefghijk', 60, 480, 700)).rows[0].id));
}

// =====================================================================================
// MOBA PRO 062: borders in the leaderboard
// =====================================================================================
{
  const [P, E] = ['00000000-0000-4000-8062-000000000001', '00000000-0000-4000-8062-000000000002'];
  await db.exec(`insert into auth.users (id) values ('${P}'), ('${E}')`);
  const row = async (slug) => (await db.query(`select id from public.cosmetic_items where slug = '${slug}'`)).rows[0].id;
  const [dragon, plate] = [await row('wave1-border-dragon'), await row('wave2-plate-void')];
  await db.exec(`insert into public.user_cosmetics (user_id, cosmetic_id, source) values ('${P}', '${dragon}', 'grant'), ('${P}', '${plate}', 'grant')`);
  for (const i of [dragon, plate]) await as('authenticated', P, `select public.equip_cosmetic('${i}')`);
  const number = async (who) => (await db.query(`select player_number from public.profiles where id = '${who}'`)).rows[0].player_number;
  const [p, e] = [await number(P), await number(E)];
  const worn = async () => (await as('anon', null, `select * from public.get_worn_borders(array[${p}, ${e}]::bigint[])`)).rows;
  check('062: a list gets worn borders only', (await worn()).length === 1 && (await worn())[0].cosmetic_id === dragon);
  await db.exec(`update public.profiles set profile_visibility = 'private' where id = '${P}'`);
  check('062: a hidden profile shows none', (await worn()).length === 0);
}

// =====================================================================================
// MOBA PRO 063: the second look, and the moments the reviewer keeps
// =====================================================================================
{
  const id = (await as('authenticated', ADMIN, `select public.admin_add_match_analysis('zzzzzzzzzzz', 'Game', 0, 100, 130) as id`)).rows[0].id;
  const state = async () => (await db.query(`select * from public.match_analyses where id = '${id}'`)).rows[0];
  await db.exec(`update public.match_analyses set status = 'check', play = '{"winner":"red","moments":[{"ar":"a"},{"ar":"b"},{"ar":"c"}]}', updated_at = now() - interval '4 hours', called_at = now() where id = '${id}'; select public.match_analysis_tick()`);
  check('063: a stuck second look still reaches the reviewer', (await state()).status === 'review' && (await state()).error === 'check_failed');
  await as('authenticated', ADMIN, `select public.admin_review_match_analysis('${id}', true, '', null, array[2, 0])`);
  check('063: only the chosen moments stay, in order', (await state()).play.moments.map((x) => x.ar).join() === 'a,c' && (await state()).play.winner === 'red');
  await as('authenticated', ADMIN, `select public.admin_review_match_analysis('${id}', true, 'again')`);
  check('063: without a choice all stay', (await state()).play.moments.length === 2);
}

// =====================================================================================
// MOBA PRO 064: the blue and the green check
// =====================================================================================
{
  const ids = [1, 2, 3].map((n) => `00000000-0000-4000-8064-00000000000${n}`);
  const [now, old, none] = ids;
  await db.exec(`insert into auth.users (id) values ${ids.map((i) => `('${i}')`).join(',')}`);
  let n = 640640640;
  const verify = async (who, at) => {
    n += 1;
    await db.exec(`insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url) values ('${who}', '${n}', '4021', 100, '${who}/a.png');
      update public.player_verifications set status = 'approved', reviewed_by = '${ADMIN}', reviewed_at = now(), verified_at = ${at}, expires_at = '2099-12-31' where user_id = '${who}' and status = 'pending'`);
  };
  await verify(now, 'now()');
  await verify(old, `now() - interval '200 days'`);
  const numbers = (await db.query(`select id, player_number from public.profiles where id = any (array[${ids.map((i) => `'${i}'`).join(',')}]::uuid[])`)).rows;
  const numberOf = (id) => numbers.find((r) => r.id === id).player_number;
  const marks = async () => Object.fromEntries((await as('anon', null, `select * from public.get_account_marks(array[${ids.map(numberOf).join(',')}]::bigint[])`)).rows.map((r) => [r.player_number, r.mark]));
  const seen = await marks();
  check('064: verified this season is green, earlier is blue, never is nothing', seen[numberOf(now)] === 'season' && seen[numberOf(old)] === 'verified' && !(numberOf(none) in seen));
  await db.exec(`insert into public.player_verifications (user_id, mlbb_player_id, mlbb_server_id, total_matches, screenshot_url) values ('${old}', '${n}', '4021', 100, '${old}/b.png')`);
  check('064: a renewal that waits keeps the blue check', (await marks())[numberOf(old)] === 'verified');
  await as('authenticated', ADMIN, `select public.approve_player_verification((select id from public.player_verifications where user_id = '${old}' and status = 'pending'))`);
  check('064: and turns green once approved', (await marks())[numberOf(old)] === 'season');
  await db.exec(`update public.profiles set profile_visibility = 'private' where id = '${now}'`);
  check('064: a hidden profile shows no check', !(numberOf(now) in (await marks())));
}

// =====================================================================================
// MOBA PRO 065: ideas, designs and skins from players
// =====================================================================================
{
  const [ME, OTHER] = [1, 2].map((n) => `00000000-0000-4000-8065-00000000000${n}`);
  await db.exec(`insert into auth.users (id) values ('${ME}'), ('${OTHER}')`);
  const up = (who, name) => as('authenticated', who, `insert into storage.objects (bucket_id, name, owner) values ('idea-pictures', '${name}', '${who}') returning id`);
  const see = async (who) => (await as('authenticated', who, `select name from storage.objects where bucket_id = 'idea-pictures'`)).rows.length;
  check('065: the bucket is private', (await db.query(`select public from storage.buckets where id = 'idea-pictures'`)).rows[0].public === false);
  for (const kind of ['idea', 'design', 'skin']) await as('authenticated', ME, `insert into public.support_tickets (user_id, category, subject) values ('${ME}', '${kind}', 'My idea')`);
  await expectError('065: other kinds are still refused', () => as('authenticated', ME, `insert into public.support_tickets (user_id, category, subject) values ('${ME}', 'poem', 'My idea')`));
  await up(ME, `${ME}/1.png`);
  await expectError('065: nobody uploads to the folder of another player', () => up(OTHER, `${ME}/2.png`));
  check('065: the picture is seen by its owner and the team only', (await see(ME)) === 1 && (await see(ADMIN)) === 1 && (await see(OTHER)) === 0);
  await expectError('065: guests cannot ask about uploads', () => as('anon', null, `select public.can_upload_idea_picture()`));
  for (const n of [2, 3, 4, 5]) await up(ME, `${ME}/${n}.png`);
  await expectError('065: five pictures a day', () => up(ME, `${ME}/6.png`));
  await as('authenticated', ME, `select public.begin_account_deletion('DELETE')`);
  await expectError('065: the account does not go before its pictures', () => as('authenticated', ME, `select public.delete_my_account('DELETE')`));
  await as('authenticated', ME, `delete from storage.objects where bucket_id = 'idea-pictures'`);
  await as('authenticated', ME, `select public.delete_my_account('DELETE')`);
  check('065: then it goes', (await db.query(`select 1 from auth.users where id = '${ME}'`)).rows.length === 0);
}

// =====================================================================================
// MOBA PRO 066: whole videos in the queue, and lessons from approved games
// =====================================================================================
{
  const A = '00000000-0000-4000-8066-000000000001';
  const V = 'vvvvvvvvvvv';
  await db.exec(`insert into auth.users (id) values ('${A}')`);
  const add = async (who, ids) => (await as('authenticated', who, `select public.admin_add_match_videos(array[${ids.map((x) => `'${x}'`).join(',')}]) as n`)).rows[0].n;
  await expectError('066: players do not add videos', () => add(A, [V]));
  check('066: links are added once each', (await add(ADMIN, [V, 'wwwwwwwwwww', V])) === 2 && (await add(ADMIN, [V])) === 0);
  await expectError('066: only video ids', () => add(ADMIN, ['https://a.b']));
  check('066: players see no video', (await as('authenticated', A, 'select id from public.match_videos')).rows.length === 0);
  await expectError('066: the secret is not readable', () => as('authenticated', ADMIN, 'select token from public.match_videos'));
  const vid = (await db.query(`select id from public.match_videos where video_id = '${V}'`)).rows[0].id;
  const split = `select public.match_video_split('${vid}', '[{"draft_start":100,"game_start":500,"game_end":1500},{"draft_start":2000,"game_start":2400,"game_end":3500}]') as n`;
  await expectError('066: an admin does not split by hand', () => as('authenticated', ADMIN, split));
  await db.exec(`update public.match_videos set status = 'scan', title = 'Cup final' where id = '${vid}'; insert into public.match_analyses (video_id, title, draft_start, game_start, game_end) values ('${V}', 'By hand', 90, 510, 1490)`);
  const notes = async () => (await db.query(`select body from public.notifications where body ->> 'en' like '%Cup final%'`)).rows;
  check('066: a game that is already there is not added twice', (await db.query(split)).rows[0].n === 1);
  const games = (await db.query(`select id, title from public.match_analyses where video_id = '${V}' order by game_start`)).rows;
  check('066: the new game carries the name of the video and its number', games.length === 2 && games[1].title === 'Cup final, game 2');
  await db.exec(`update public.match_analyses set status = 'failed' where id = '${games[0].id}'`);
  check('066: no notice while a game waits', (await notes()).length === 0);
  await db.exec(`update public.match_analyses set status = 'review', draft = '{"blue":{"picks":[{"hero":"Chou","slug":"chou"}]},"red":{"picks":[{"hero":"Gloo","slug":"gloo"}]}}',
    play = '{"moments":[{"at":100,"t":160,"kind":"fight","ar":"Gloo x","why":"w","lesson":"l"},{"at":-1,"kind":"fight","ar":"Chou","why":"w","lesson":"l"},{"at":5,"kind":"fight","ar":"Chou y","why":"w","lesson":"l2"}]}' where id = '${games[1].id}'`);
  const owners = (await db.query(`select 1 from public.admin_roles where role = 'super_admin'`)).rows.length;
  check('066: one notice when the video is done', owners > 0 && (await notes()).length === owners && (await notes())[0].body.en.includes('1 ready to review, 1 not'));
  const lessons = async (hero = 'null') => (await as('anon', null, `select * from public.get_match_lessons(${hero}) where video_id = '${V}'`)).rows;
  check('066: a reading nobody approved is not a lesson', (await lessons()).length === 0);
  await as('authenticated', ADMIN, `select public.admin_review_match_analysis('${games[1].id}', true, '')`);
  const all = await lessons();
  check('066: approved moments with a time are lessons, for guests too', all.length === 2 && all[0].at_second === 2550 && all[1].at_second === 2395 && all[0].heroes.join() === 'gloo');
  check('066: a hero finds the moments that name him', (await lessons(`'chou'`)).map((x) => x.lesson).join() === 'l2');
  await db.exec(`update public.match_videos set status = 'failed' where id = '${vid}'`);
  await as('authenticated', ADMIN, `select public.admin_change_match_video('${vid}', 'retry')`);
  await as('authenticated', ADMIN, `select public.admin_change_match_video('${vid}', 'delete')`);
  check('066: a deleted video can be added again', (await add(ADMIN, [V])) === 1);
  await db.exec(`update public.match_analyses set status = 'play', next_at = now() + interval '20 minutes', called_at = now() - interval '1 minute', updated_at = now() - interval '5 hours' where id = '${games[0].id}'; select public.match_analysis_tick()`);
  check('066: waiting for the quota is not a failure', (await db.query(`select status from public.match_analyses where id = '${games[0].id}'`)).rows[0].status === 'play');
}

// =====================================================================================
// MOBA PRO 067: live challenges
// =====================================================================================
{
  const [A, B, C] = [1, 2, 3].map((n) => `00000000-0000-4000-8067-00000000000${n}`);
  await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}'), ('${C}')`);
  const open = async (who = ADMIN, options = `'Us','Them',' '`, coins = 20) => (await as('authenticated', who, `select public.admin_open_live_challenge('Who wins this game?', array[${options}], ${coins}, 5) as id`)).rows[0].id;
  const answer = (who, id, n) => as('authenticated', who, `select public.answer_live_challenge('${id}', ${n})`);
  const see = async (who) => (await (who ? as('authenticated', who, 'select * from public.get_live_challenge()') : as('anon', null, 'select * from public.get_live_challenge()'))).rows[0];
  const end = (who, id, n) => as('authenticated', who, `select public.admin_end_live_challenge('${id}', ${n}) as n`);
  const coins = async (who) => (await db.query(`select coins_balance from public.wallets where user_id = '${who}'`)).rows[0]?.coins_balance ?? 0;
  await expectError('067: players do not open challenges', () => open(A));
  await expectError('067: one choice is not a question', () => open(ADMIN, `'Us',''`));
  await expectError('067: the same choice twice is refused', () => open(ADMIN, `'Us','us'`));
  await expectError('067: at most 50 Coins', () => open(ADMIN, `'Us','Them'`, 51));
  const id = await open();
  await expectError('067: one challenge at a time', () => open());
  const before = [await coins(A), await coins(B)];
  await answer(A, id, 1);
  await answer(B, id, 2);
  await expectError('067: an answer does not change', () => answer(A, id, 2));
  await expectError('067: only a choice on the list', () => answer(C, id, 3));
  await expectError('067: guests do not answer', () => as('anon', null, `select public.answer_live_challenge('${id}', 1)`));
  const during = await see(A);
  check('067: he sees his answer, and nobody sees the counts yet', during.my_choice === 1 && during.counts === null && during.correct === null && during.options.length === 2 && (await see(null)).my_choice === null);
  check('067: answers of others are closed', (await as('authenticated', B, 'select * from public.live_challenge_answers')).rows.length === 0 && (await as('authenticated', B, 'select * from public.live_challenges')).rows.length === 0);
  await expectError('067: players do not end it', () => end(A, id, 1));
  check('067: the right answer is paid, once', (await end(ADMIN, id, 1)).rows[0].n === 1 && (await coins(A)) === before[0] + 20 && (await coins(B)) === before[1]);
  await expectError('067: it is not paid twice', () => end(ADMIN, id, 1));
  await expectError('067: no answer after the end', () => answer(C, id, 1));
  const after = await see(B);
  check('067: then everyone sees the result', after.correct === 1 && after.winners === 1 && after.counts.join() === '1,1');
  const next = await open();
  await answer(A, next, 1);
  await db.exec(`update public.live_challenges set closes_at = now() - interval '1 second' where id = '${next}'`);
  await expectError('067: no answer after the time', () => answer(B, next, 1));
  await end(ADMIN, next, 'null');
  check('067: a cancelled one pays nobody', (await coins(A)) === before[0] + 20);
  await db.exec(`insert into public.live_challenges (question, options, coins, closes_at, status, correct, ended_at) select 'Old question', array['a','b'], 1, now(), 'settled', 1, now() from generate_series(1, 9)`);
  await expectError('067: ten a day', () => open());
}

const rlsOff = await db.query(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);
check('RLS enabled on every table ' + JSON.stringify(rlsOff.rows), rlsOff.rows.length === 0);
