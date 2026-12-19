-- =====================================================================================
-- 025: Global search, community part (ROADMAP 2.3)
--   Heroes / items / counters are searched offline in the app (SQLite). This function adds
--   the online part: players (by number or name), teams (name or tag) and tournaments.
--   * Players respect privacy: only cards the caller may see (can_view_profile), never
--     suspended accounts. No internal ids are returned.
--   * Arabic-aware: alef / ya / ta-marbuta variants and tatweel are folded on both sides.
--   * Guests can search (public data only). At most 10 results per group.
-- =====================================================================================
create or replace function public.normalize_search(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(
    translate(lower(coalesce(p_text, '')), 'أإآٱىةـ', 'اااايه'),
    '\s+', ' ', 'g'));
$$;

create or replace function public.search_community(p_query text, p_limit integer default 5)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := public.normalize_search(p_query);
  v_like text;
  v_num bigint;
  v_limit int := least(greatest(coalesce(p_limit, 5), 1), 10);
begin
  if char_length(v_q) < 2 and v_q !~ '^[0-9]+$' then
    return jsonb_build_object('players', '[]'::jsonb, 'teams', '[]'::jsonb, 'tournaments', '[]'::jsonb);
  end if;
  v_q := left(v_q, 60);
  v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  if v_q ~ '^#?[0-9]{1,15}$' then
    v_num := ltrim(v_q, '#')::bigint;
  end if;

  return jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(x.j order by x.exact desc, x.xp desc) from (
        select jsonb_build_object(
                 'player_number', p.player_number,
                 'display_name', p.display_name,
                 'country_code', p.country_code,
                 'level', public.player_level(coalesce(w.xp_balance, 0))
               ) as j,
               (p.player_number = v_num) as exact,
               coalesce(w.xp_balance, 0) as xp
        from public.profiles p
        left join public.wallets w on w.user_id = p.id
        where (p.player_number = v_num or public.normalize_search(p.display_name) like v_like escape '\')
          and public.can_view_profile(p.id)
          and not public.is_user_suspended(p.id)
        order by (p.player_number = v_num) desc, coalesce(w.xp_balance, 0) desc
        limit v_limit
      ) x
    ), '[]'::jsonb),
    'teams', coalesce((
      select jsonb_agg(x.j) from (
        select jsonb_build_object(
                 'id', t.id, 'name', t.name, 'tag', t.tag, 'logo_url', t.logo_url,
                 'members', (select count(*) from public.team_members m where m.team_id = t.id)
               ) as j
        from public.teams t
        where t.deleted_at is null
          and (public.normalize_search(t.name) like v_like escape '\' or public.normalize_search(t.tag) like v_like escape '\')
        order by t.created_at desc
        limit v_limit
      ) x
    ), '[]'::jsonb),
    'tournaments', coalesce((
      select jsonb_agg(x.j) from (
        select jsonb_build_object(
                 'id', t.id, 'title', t.title, 'status', t.status, 'starts_at', t.starts_at,
                 'team_size', t.team_size, 'banner_url', t.banner_url
               ) as j
        from public.tournaments t
        where t.deleted_at is null and t.status <> 'draft'
          and (public.normalize_search(t.title ->> 'ar') like v_like escape '\'
               or public.normalize_search(t.title ->> 'en') like v_like escape '\')
        order by (t.status in ('registration', 'in_progress')) desc, t.starts_at desc nulls last
        limit v_limit
      ) x
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.search_community(text, integer) from public;
grant execute on function public.search_community(text, integer) to anon, authenticated;
