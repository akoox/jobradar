-- Serialize publication of one imported source generation across batch workers.
create or replace function public.jobradar_finish_import(p_run uuid,p_source text) returns boolean
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_run::text,0));
  if exists(select 1 from jobradar_imports where run_id=p_run and total_batches is not null)
     and (select count(*) from jobradar_imports where run_id=p_run)<>(select max(total_batches) from jobradar_imports where run_id=p_run)
  then return false; end if;
  if not exists(select 1 from jobradar_imports where run_id=p_run and source=p_source)
     or exists(select 1 from jobradar_imports where run_id=p_run and source=p_source and processed_jobs is null)
  then return false; end if;
  insert into jobradar_cache(source,timestamp,jobs)
    select p_source,max(b.timestamp),coalesce(jsonb_agg(j.job order by b.offset_index,j.ordinality) filter(where j.job is not null),'[]'::jsonb)
    from jobradar_imports b left join lateral jsonb_array_elements(b.processed_jobs) with ordinality j(job,ordinality) on true
    where b.run_id=p_run and b.source=p_source
    on conflict(source) do update set timestamp=excluded.timestamp,jobs=excluded.jobs
    where jobradar_cache.timestamp<=excluded.timestamp;
  delete from jobradar_imports where run_id=p_run and source=p_source;
  return true;
end;
$$;
