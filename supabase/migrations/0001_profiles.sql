-- Commonplace · 0001 · Individual profiles
-- Run once in Supabase → SQL Editor. Safe to re-run (idempotent).
--
-- One row per auth user, created automatically on sign-up by a trigger.
-- Users can read every profile (profiles are public by default) but can only
-- edit their own row, and only the columns listed in the GRANTs below —
-- role / status / verification / account_type can't be changed from the browser.

create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  account_type  text not null default 'individual' check (account_type in ('individual', 'institution')),
  name          text not null default '',
  username      text unique check (username ~ '^[a-z0-9._]{3,24}$'),
  headline      text check (char_length(headline) <= 60),
  location      text,
  country       text not null default '',
  bio           text check (char_length(bio) <= 280),
  avatar_url    text,
  interests     text[] not null default '{}',
  -- Portfolio extras edited on /profile/edit: skills, socials, categories, privacy.
  details       jsonb not null default '{}'::jsonb,
  onboarded     boolean not null default false,
  role          text not null default 'member' check (role in ('member', 'admin')),
  status        text not null default 'active' check (status in ('active', 'restricted', 'suspended')),
  verification  text not null default 'unverified' check (verification in ('unverified', 'pending', 'verified')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Keep updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Create the profile when someone signs up. Only individual accounts use Supabase Auth
-- for now, so account_type is always 'individual' regardless of what the client sends.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, account_type)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    'individual'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: anyone who signed up before this script ran gets a profile too.
insert into public.profiles (id, name, account_type)
select u.id, coalesce(nullif(trim(u.raw_user_meta_data ->> 'name'), ''), split_part(u.email, '@', 1)), 'individual'
from auth.users u
on conflict (id) do nothing;

-- Row Level Security
alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Column-level privileges: the browser may only write profile fields, never
-- role / status / verification / account_type (those stay server/admin-only).
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert (id, name, username, headline, location, country, bio, avatar_url, interests, details, onboarded)
  on public.profiles to authenticated;
grant update (name, username, headline, location, country, bio, avatar_url, interests, details, onboarded)
  on public.profiles to authenticated;
