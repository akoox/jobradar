-- DDL template for remote Supabase apply_migration. Not applied yet.
-- The Mini App talks to the bot API; all database tables are server-only.
create table if not exists public.jobradar_users (
  id text primary key check (id ~ '^[0-9]{1,20}$'),
  filters jsonb not null default '{}'::jsonb,
  alerts boolean not null default false
);
create table if not exists public.jobradar_saved (
  user_id text not null references public.jobradar_users(id) on delete cascade,
  job_id text not null,
  job jsonb not null,
  created_at timestamptz not null default now(),
  primary key(user_id,job_id)
);
create table if not exists public.jobradar_delivered (
  user_id text not null references public.jobradar_users(id) on delete cascade,
  job_id text not null,
  primary key(user_id,job_id)
);
create table if not exists public.jobradar_cache (
  source text primary key,
  timestamp bigint not null,
  jobs jsonb not null
);
create table if not exists public.jobradar_meta (key text primary key,value text not null);
create table if not exists public.jobradar_leases (key text primary key,expires_at timestamptz not null);
create table if not exists public.jobradar_sessions (
  user_id text primary key references public.jobradar_users(id) on delete cascade,
  session jsonb not null,
  expires_at timestamptz not null
);
alter table public.jobradar_users enable row level security;
alter table public.jobradar_saved enable row level security;
alter table public.jobradar_delivered enable row level security;
alter table public.jobradar_cache enable row level security;
alter table public.jobradar_meta enable row level security;
alter table public.jobradar_leases enable row level security;
alter table public.jobradar_sessions enable row level security;
revoke all on public.jobradar_users,public.jobradar_saved,public.jobradar_delivered,public.jobradar_cache,public.jobradar_meta,public.jobradar_leases,public.jobradar_sessions from public,anon,authenticated;
grant select,insert,update,delete on public.jobradar_users,public.jobradar_saved,public.jobradar_delivered,public.jobradar_cache,public.jobradar_meta,public.jobradar_leases,public.jobradar_sessions to service_role;

-- Atomic lease prevents multiple cloud workers from fetching the same provider
-- during the six-hour provider cooldown. No SECURITY DEFINER or client access.
create or replace function public.jobradar_claim(p_key text,p_ttl_ms bigint)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  if p_ttl_ms < 1000 or p_ttl_ms > 86400000 then raise exception 'Invalid lease duration'; end if;
  insert into public.jobradar_leases(key,expires_at)
    values (p_key,now()+p_ttl_ms*interval '1 millisecond')
    on conflict(key) do update set expires_at=excluded.expires_at
    where jobradar_leases.expires_at <= now();
  return found;
end;
$$;
revoke execute on function public.jobradar_claim(text,bigint) from public,anon,authenticated;
grant execute on function public.jobradar_claim(text,bigint) to service_role;
