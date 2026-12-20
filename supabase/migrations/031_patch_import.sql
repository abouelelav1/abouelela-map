-- =====================================================================================
-- 031: Patch notes come in through the admin dashboard.
--
-- The website's article endpoint refuses server requests (HTTP 405), so the sync only records
-- that a new patch exists (version, title, date) from the news list. An admin then pastes the
-- patch notes text from mobilelegends.com into the dashboard; admin_import_patch() parses the
-- "Hero Adjustments" section into buffs / nerfs / adjustments per hero.
-- =====================================================================================

-- News list → patch rows (without details).
create or replace function public.official_ingest_news(p_payload jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n jsonb;
  v_version text;
  v_count integer := 0;
begin
  for n in select * from jsonb_array_elements(coalesce(p_payload #> '{data,records}', '[]'::jsonb)) loop
    v_version := substring(coalesce(n #>> '{data,title}', '') from '([0-9]+\.[0-9]+\.[0-9]+)\s+PATCH');
    continue when v_version is null;
    insert into public.official_patches (version, news_id, title, published_at)
    values (v_version, nullif(n ->> 'id', '')::bigint, n #>> '{data,title}', to_timestamp(nullif(n #>> '{data,start_time}', '')::bigint / 1000.0))
    on conflict (version) do update set news_id = coalesce(excluded.news_id, public.official_patches.news_id),
      title = excluded.title, published_at = coalesce(excluded.published_at, public.official_patches.published_at);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.official_ingest_news(jsonb) from public, anon, authenticated;

create or replace function public.official_sync_ingest()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  q record;
  v_body jsonb;
  v_n integer := 0;
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  for q in
    select r.*, resp.status_code, resp.content
    from public.official_sync_requests r
    join net._http_response resp on resp.id = r.net_request_id
    where r.processed_at is null
    order by (r.kind = 'heroes') desc, r.id
  loop
    begin
      if q.status_code is distinct from 200 then
        update public.official_sync_requests set processed_at = now(), error = 'http ' || coalesce(q.status_code::text, 'none') where id = q.id;
        continue;
      end if;
      v_body := q.content::jsonb;
      if q.kind = 'heroes' then
        perform public.official_ingest_heroes(v_body);
      elsif q.kind = 'stats' then
        perform public.official_ingest_stats(v_body, (q.params ->> 'window')::smallint, (q.params ->> 'matchType')::smallint);
      elsif q.kind = 'news' then
        perform public.official_ingest_news(v_body);
      end if;
      update public.official_sync_requests set processed_at = now() where id = q.id;
      v_n := v_n + 1;
    exception when others then
      update public.official_sync_requests set processed_at = now(), error = left(sqlerrm, 300) where id = q.id;
    end;
  end loop;
  update public.official_sync_requests set processed_at = now(), error = 'no response'
    where processed_at is null and created_at < now() - interval '2 hours';
  delete from public.official_sync_requests where created_at < now() - interval '7 days';
  return v_n;
end;
$$;
revoke all on function public.official_sync_ingest() from public, anon, authenticated;

-- Plain text works too: lines are split on new lines either way.
create or replace function public.admin_import_patch(p_version text, p_text text, p_published_on date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changes jsonb;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  if p_version !~ '^[0-9]+\.[0-9]+\.[0-9]+$' then
    raise exception 'version must look like 2.2.38' using errcode = 'check_violation';
  end if;
  v_changes := public.official_parse_patch(p_text);
  if jsonb_array_length(v_changes) = 0 then
    raise exception 'no hero adjustments found (include the "Hero Adjustments" section)' using errcode = 'check_violation';
  end if;
  insert into public.official_patches (version, title, published_at, hero_changes)
  values (p_version, p_version || ' PATCH NOTES', coalesce(p_published_on::timestamptz, now()), v_changes)
  on conflict (version) do update set hero_changes = excluded.hero_changes,
    published_at = coalesce(p_published_on::timestamptz, public.official_patches.published_at), synced_at = now();
  return jsonb_build_object('version', p_version, 'heroes', jsonb_array_length(v_changes),
    'buffs', (select count(*) from jsonb_array_elements(v_changes) c where c ->> 'direction' = 'buff'),
    'nerfs', (select count(*) from jsonb_array_elements(v_changes) c where c ->> 'direction' = 'nerf'));
end;
$$;
revoke all on function public.admin_import_patch(text, text, date) from public, anon;
grant execute on function public.admin_import_patch(text, text, date) to authenticated;

