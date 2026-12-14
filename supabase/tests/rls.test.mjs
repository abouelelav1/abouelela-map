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
const rlsOff = await db.query(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);
check('RLS enabled on every table ' + JSON.stringify(rlsOff.rows), rlsOff.rows.length === 0);
