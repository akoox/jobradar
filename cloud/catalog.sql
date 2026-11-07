-- Compact list reads; full descriptions only leave Postgres for a selected job.
-- All functions remain server-only under the existing service-role boundary.
create or replace function public.jobradar_catalog(p_query text default '', p_id text default null)
returns table(source text, "timestamp" bigint, jobs jsonb, total_count bigint)
language sql stable security invoker set search_path=public,pg_temp as $$
  select c.source,c.timestamp,
    coalesce((select jsonb_agg(case when p_id is null then j - 'description' - 'requirements' - 'difficultyReason' else j end)
      from jsonb_array_elements(c.jobs) j
      where (p_id is null or j->>'id'=p_id)
      and not exists (
        select 1 from regexp_split_to_table(lower(trim(coalesce(p_query,''))), E'\\s+') q
        where q<>'' and not case
          when q in ('c#','csharp') then coalesce(j->'skills','[]'::jsonb) ? 'C#'
          when q in ('.net','dotnet') then coalesce(j->'skills','[]'::jsonb) ? '.NET'
          when q in ('cybersecurity','cyber-security','infosec') then j->>'role'='security'
          else position(q in lower(concat_ws(' ',j->>'title',j->>'company',j->>'description',j->'skills'))) > 0
        end
      )), '[]'::jsonb),jsonb_array_length(c.jobs)::bigint
  from public.jobradar_cache c
  where c.timestamp > (extract(epoch from now())*1000)::bigint - 172800000
  order by c.source;
$$;
revoke execute on function public.jobradar_catalog(text,text) from public,anon,authenticated;
grant execute on function public.jobradar_catalog(text,text) to service_role;
