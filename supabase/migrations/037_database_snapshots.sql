-- =====================================================================================
-- 037: Daily snapshots inside the database (ROADMAP 1.6, first half)
--
--   Protects against a wrong delete, a bad admin edit or a faulty migration. It does NOT protect
--   against losing the whole Supabase project: that needs a copy outside Supabase.
--
--   backup.take_snapshot(label)              copies every table in one statement, so the copy is consistent.
--   backup.restore_rows(id, table, mode)     'missing'   adds back rows that are gone (default)
--                                            'overwrite' also resets existing rows to the snapshot
--   backup.list                              what each snapshot holds
--
--   Skipped because they can be fetched again or are only logs: official_* data and analytics_events.
--   Kept for 7 days. A deleted account can therefore remain in a snapshot for up to 7 days.
--   The schema is not exposed by the API and nobody but the database owner can use it.
-- =====================================================================================
create schema if not exists backup;
revoke all on schema backup from public, anon, authenticated;

create table backup.snapshots (
  id bigint generated always as identity primary key,
  label text not null default 'daily',
  taken_at timestamptz not null default now()
);
create table backup.snapshot_tables (
  snapshot_id bigint not null references backup.snapshots (id) on delete cascade,
  table_name text not null,
  row_count integer not null,
  rows jsonb not null,
  primary key (snapshot_id, table_name)
);
alter table backup.snapshots enable row level security;
alter table backup.snapshot_tables enable row level security;

create view backup.list with (security_invoker = true) as
  select s.id, s.label, s.taken_at, count(t.*)::int as tables, coalesce(sum(t.row_count), 0)::int as rows,
    pg_size_pretty(coalesce(sum(pg_column_size(t.rows)), 0)) as size
  from backup.snapshots s left join backup.snapshot_tables t on t.snapshot_id = s.id
  group by s.id order by s.id desc;

create or replace function backup.take_snapshot(p_label text default 'daily', p_keep_days integer default 7)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_sql text;
begin
  insert into backup.snapshots (label) values (coalesce(nullif(btrim(p_label), ''), 'daily')) returning id into v_id;
  select string_agg(format(
      'select %s::bigint, %L, count(*)::int, coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from %I.%I t',
      v_id, n.nspname || '.' || c.relname, n.nspname, c.relname), ' union all ')
    into v_sql
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and (
    (n.nspname = 'public' and c.relname not in ('official_hero_stats', 'official_heroes', 'official_sync_requests', 'analytics_events'))
    or (n.nspname = 'auth' and c.relname in ('users', 'identities')));
  execute 'insert into backup.snapshot_tables (snapshot_id, table_name, row_count, rows) ' || v_sql;
  -- Old daily copies go only after the new one is in; named snapshots are kept until removed by hand.
  delete from backup.snapshots
    where label = 'daily' and id <> v_id and taken_at < now() - make_interval(days => greatest(p_keep_days, 1));
  return v_id;
end;
$$;

create or replace function backup.restore_rows(p_snapshot_id bigint, p_table text, p_mode text default 'missing')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows jsonb;
  v_rel regclass := to_regclass(p_table);
  v_public boolean := p_table like 'public.%';
  v_cols text;
  v_key text;
  v_set text;
  v_count integer;
begin
  if p_mode not in ('missing', 'overwrite') then
    raise exception 'mode must be missing or overwrite';
  end if;
  select rows into v_rows from backup.snapshot_tables where snapshot_id = p_snapshot_id and table_name = p_table;
  if v_rows is null or v_rel is null then
    raise exception 'snapshot % has no table %', p_snapshot_id, p_table;
  end if;
  if jsonb_array_length(v_rows) = 0 then
    return 0;
  end if;
  -- Only columns that existed at that time, so columns added later keep their defaults.
  select string_agg(format('%I', a.attname), ', ' order by a.attnum),
         string_agg(format('%1$I = excluded.%1$I', a.attname), ', ' order by a.attnum)
           filter (where not exists (select 1 from pg_catalog.pg_index i where i.indrelid = v_rel and i.indisprimary and a.attnum = any (i.indkey)))
    into v_cols, v_set
  from pg_catalog.pg_attribute a
  where a.attrelid = v_rel and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and (v_rows -> 0) ? a.attname;
  select string_agg(format('%I', a.attname), ', ') into v_key
  from pg_catalog.pg_index i join pg_catalog.pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
  where i.indrelid = v_rel and i.indisprimary;

  -- Restoring must not send notifications, pay rewards or be refused by edit guards.
  if v_public then
    execute format('alter table %s disable trigger user', v_rel);
  end if;
  execute format('insert into %s (%s) overriding system value select %s from jsonb_populate_recordset(null::%s, $1) %s',
    v_rel, v_cols, v_cols, v_rel,
    case when p_mode = 'overwrite' and v_key is not null and v_set is not null
      then format('on conflict (%s) do update set %s', v_key, v_set) else 'on conflict do nothing' end)
    using v_rows;
  get diagnostics v_count = row_count;
  if v_public then
    execute format('alter table %s enable trigger user', v_rel);
  end if;
  return v_count;
end;
$$;

revoke all on all tables in schema backup from public, anon, authenticated;
revoke all on function backup.take_snapshot(text, integer) from public, anon, authenticated;
revoke all on function backup.restore_rows(bigint, text, text) from public, anon, authenticated;

-- 04:10 Cairo in winter. pg_cron exists only on Supabase.
do $cron$
begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.schedule('daily-snapshot', '10 2 * * *', 'select backup.take_snapshot()');
  end if;
end;
$cron$;
