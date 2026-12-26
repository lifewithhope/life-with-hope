-- Life With Hope starter schema. Run this in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.health_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null check (entry_type in ('Blood pressure','Blood glucose','Weight','Temperature','Other')),
  value text not null check (char_length(value) <= 40),
  unit text,
  recorded_at timestamptz not null default now(),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists health_entries_user_recorded_idx
on public.health_entries (user_id, recorded_at desc);

alter table public.profiles enable row level security;
alter table public.health_entries enable row level security;

create policy "Users can read their own profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Users can update their own profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Users can read their own health entries"
on public.health_entries for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can add their own health entries"
on public.health_entries for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own health entries"
on public.health_entries for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own health entries"
on public.health_entries for delete to authenticated
using ((select auth.uid()) = user_id);
