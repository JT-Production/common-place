-- Commonplace · 0002 · Phase 0: profile photos, account deletion, admin helper, Google profile data
-- Run once in Supabase → SQL Editor, AFTER 0001_profiles.sql. Safe to re-run.

-- ───────────── 1. Profile photos (Storage bucket "avatars") ─────────────
-- Public bucket: anyone can VIEW a photo by its URL. Each user may only upload, replace or
-- delete files inside their own folder: avatars/<their user id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Avatar owners can list their files" on storage.objects;
create policy "Avatar owners can list their files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatar owners can upload" on storage.objects;
create policy "Avatar owners can upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatar owners can update" on storage.objects;
create policy "Avatar owners can update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Avatar owners can delete" on storage.objects;
create policy "Avatar owners can delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ───────────── 2. Self-service account deletion ─────────────
-- Lets a signed-in user delete ONLY their own account. No service-role key needed in the app.
-- Their profile row is removed automatically (on delete cascade). The app deletes their photos first.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ───────────── 3. Admin helper (used by future RLS policies) ─────────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ───────────── 4. Google sign-in: keep name + photo from the Google profile ─────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, avatar_url, account_type)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(new.email, '@', 1)
    ),
    nullif(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), ''),
    'individual'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ───────────── 5. Make yourself the first admin ─────────────
-- Put the email you signed up with between the quotes, then run just this statement:
--
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');
--
-- Check it worked:
--   select u.email, p.role from public.profiles p join auth.users u on u.id = p.id;
