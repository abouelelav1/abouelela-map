-- 033: patch notes pasted from Windows use CRLF line endings; strip carriage returns first.
create or replace function public.official_parse_patch(p_html text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text;
  v_line text;
  v_in boolean := false;
  v_cur jsonb := null;
  v_out jsonb := '[]'::jsonb;
  m text[];
begin
  v_text := replace(coalesce(p_html, ''), chr(13), '');
  v_text := regexp_replace(v_text, '<\s*(br|/div|/p|/h[1-6])\s*/?>', E'\n', 'gi');
  v_text := regexp_replace(v_text, '<[^>]+>', '', 'g');
  v_text := replace(replace(replace(v_text, '&nbsp;', ' '), '&gt;', '>'), '&amp;', '&');
  for v_line in select btrim(x) from regexp_split_to_table(v_text, E'\n') x loop
    continue when v_line = '';
    if v_line ~* '^\d+\.\s*hero adjustments' then v_in := true; continue; end if;
    if v_in and (v_line ~* '^\d+\.\s*(battlefield|system|equipment|item|emblem|bug|other|mode)' or v_line ~* '^\[bug fixes\]') then exit; end if;
    continue when not v_in;
    m := regexp_match(v_line, '^\[([^\]]+)\]\s*\((↑|↓|~)\)$');
    if m is not null and m[1] !~* '^(passive|skill|ultimate|attributes|hero feature|basic attack)' then
      if v_cur is not null then v_out := v_out || jsonb_build_array(v_cur); end if;
      v_cur := jsonb_build_object('name', m[1], 'slug', public.official_slug(m[1]),
        'direction', case m[2] when '↑' then 'buff' when '↓' then 'nerf' else 'adjust' end, 'lines', '[]'::jsonb);
    elsif v_cur is not null and jsonb_array_length(v_cur -> 'lines') < 40 then
      v_cur := jsonb_set(v_cur, '{lines}', (v_cur -> 'lines') || to_jsonb(left(v_line, 300)));
    end if;
  end loop;
  if v_cur is not null then v_out := v_out || jsonb_build_array(v_cur); end if;
  return v_out;
end;
$$;
revoke all on function public.official_parse_patch(text) from public, anon, authenticated;
