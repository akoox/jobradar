-- Telegram identity is verified by the server; no direct browser table access.
create table if not exists public.jobradar_profiles (
 user_id text primary key references public.jobradar_users(id) on delete cascade,
 data jsonb not null check(jsonb_typeof(data)='object'),
 updated_at timestamptz not null default now()
);
alter table public.jobradar_profiles enable row level security;
revoke all on public.jobradar_profiles from public,anon,authenticated;
grant select,insert,update,delete on public.jobradar_profiles to service_role;
