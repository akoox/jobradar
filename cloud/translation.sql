create table public.jobradar_translations (
  hash text primary key,
  text text not null,
  created_at timestamptz not null default now()
);
create table public.jobradar_translation_usage (
  day date primary key,
  characters integer not null check(characters>=0 and characters<=5000)
);
alter table public.jobradar_translations enable row level security;
alter table public.jobradar_translation_usage enable row level security;
revoke all on public.jobradar_translations,public.jobradar_translation_usage from public,anon,authenticated;
grant select,insert,update,delete on public.jobradar_translations,public.jobradar_translation_usage to service_role;
create function public.jobradar_translation_budget(p_characters integer) returns boolean
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  if p_characters<1 or p_characters>500 then return false; end if;
  insert into jobradar_translation_usage(day,characters) values((now() at time zone 'UTC')::date,p_characters)
    on conflict(day) do update set characters=jobradar_translation_usage.characters+excluded.characters
    where jobradar_translation_usage.characters+excluded.characters<=5000;
  return found;
end;
$$;
revoke all on function public.jobradar_translation_budget(integer) from public,anon,authenticated;
grant execute on function public.jobradar_translation_budget(integer) to service_role;
