create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table public.jobradar_imports (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  source text not null,
  offset_index integer not null,
  timestamp bigint not null,
  total_batches integer check(total_batches>0),
  raw_jobs jsonb not null,
  processed_jobs jsonb,
  created_at timestamptz not null default now(),
  unique(run_id,offset_index)
);
create index jobradar_pending_imports on public.jobradar_imports(created_at,id) where processed_jobs is null;
create table public.jobradar_updates (
  update_id bigint primary key,
  payload jsonb not null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index jobradar_pending_updates on public.jobradar_updates(created_at,update_id) where not completed;
create index jobradar_alert_users on public.jobradar_users(id) where alerts;
alter table public.jobradar_imports enable row level security;
alter table public.jobradar_updates enable row level security;
revoke all on public.jobradar_imports,public.jobradar_updates from public,anon,authenticated;
grant select,insert,update,delete on public.jobradar_imports,public.jobradar_updates to service_role;

-- Vault is not an exposed API schema. Only the server role can use this RPC.
grant usage on schema vault to service_role;
grant select on vault.decrypted_secrets to service_role;
create function public.jobradar_config() returns jsonb language sql security invoker
set search_path=public,vault,pg_temp as $$
  select coalesce(jsonb_object_agg(name,decrypted_secret),'{}'::jsonb)
  from vault.decrypted_secrets where name in ('jobradar_token','jobradar_webhook','jobradar_cron');
$$;
revoke all on function public.jobradar_config() from public,anon,authenticated;
grant execute on function public.jobradar_config() to service_role;

create function public.jobradar_finish_import(p_run uuid,p_source text) returns boolean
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
revoke all on function public.jobradar_finish_import(uuid,text) from public,anon,authenticated;
grant execute on function public.jobradar_finish_import(uuid,text) to service_role;
