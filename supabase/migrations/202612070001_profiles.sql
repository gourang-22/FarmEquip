begin;
create type public.account_role as enum ('farmer','owner');
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check(char_length(trim(full_name)) between 2 and 100),
 role public.account_role not null,
 preferred_language text not null default 'en' check(preferred_language in ('en','hi','mr')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, update(full_name,preferred_language) on public.profiles to authenticated;
create policy "Read own profile" on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy "Update own profile" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create function public.initialize_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,full_name,role) values(new.id,trim(new.raw_user_meta_data->>'full_name'),(new.raw_user_meta_data->>'role')::public.account_role);
 return new;
end $$;
revoke all on function public.initialize_profile() from public,anon,authenticated;
create trigger initialize_profile after insert on auth.users for each row execute function public.initialize_profile();
create function public.touch_profile() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now();return new;end $$;
create trigger update_profile_time before update on public.profiles for each row execute function public.touch_profile();
commit;
