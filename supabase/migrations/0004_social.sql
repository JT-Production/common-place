-- Commonplace · 0004 · Phase 2: profiles & social basics
-- Run once in Supabase → SQL Editor, AFTER 0001–0003. Safe to re-run.
--
-- Tables: follows, org_follows, posts, post_likes, post_reposts, post_comments, comment_likes,
--         bookmarks, notifications, content_reports  (+ Storage bucket "post-media")
-- Counters (likes, comments, reposts, followers, following, posts) and notifications are maintained
-- by triggers, so the browser can't fake them.

-- ───────────── Profile counters ─────────────
alter table public.profiles add column if not exists follower_count  int not null default 0;
alter table public.profiles add column if not exists following_count int not null default 0;
alter table public.profiles add column if not exists post_count      int not null default 0;
alter table public.profiles add column if not exists cover_url       text;
grant update (cover_url) on public.profiles to authenticated;

-- ───────────── Follows ─────────────
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on public.follows (followee_id);

-- Organisations are still demo records (Phase 6), so their ids are text.
create table if not exists public.org_follows (
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  org_id     text not null check (char_length(org_id) <= 64),
  created_at timestamptz not null default now(),
  primary key (user_id, org_id)
);

-- ───────────── Posts & engagement ─────────────
create table if not exists public.posts (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  kind           text not null default 'text' check (kind in ('text', 'image', 'link', 'milestone', 'raise')),
  body           text not null check (char_length(trim(body)) between 1 and 600),
  media          text[] not null default '{}' check (cardinality(media) <= 4),
  link           jsonb,          -- { "url": "...", "title": "...", "domain": "..." }
  raise_id       text,
  opportunity_id text,
  category_slug  text not null default '',
  tags           text[] not null default '{}',
  like_count     int not null default 0,
  comment_count  int not null default 0,
  repost_count   int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_author_idx on public.posts (author_id, created_at desc);

create table if not exists public.post_likes (
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create table if not exists public.post_reposts (
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create table if not exists public.post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body       text not null check (char_length(trim(body)) between 1 and 400),
  like_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);
create table if not exists public.comment_likes (
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  comment_id uuid not null references public.post_comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);
-- Bookmarks are private to their owner.
create table if not exists public.bookmarks (
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- ───────────── Notifications ─────────────
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,   -- recipient
  actor_id   uuid references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('follow', 'like', 'comment', 'repost', 'system')),
  type       text not null default 'social',                                     -- app NotificationType
  title      text not null,
  body       text not null default '',
  href       text,
  post_id    uuid references public.posts (id) on delete cascade,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ───────────── Reports on posts / comments / profiles (reviewed by admins) ─────────────
create table if not exists public.content_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null default auth.uid(),
  target_type text not null check (target_type in ('post', 'comment', 'profile')),
  target_id   text not null,
  reason      text not null check (char_length(reason) between 2 and 80),
  details     text check (char_length(details) <= 500),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at  timestamptz not null default now()
);

-- ───────────── Row Level Security ─────────────
alter table public.follows         enable row level security;
alter table public.org_follows     enable row level security;
alter table public.posts           enable row level security;
alter table public.post_likes      enable row level security;
alter table public.post_reposts    enable row level security;
alter table public.post_comments   enable row level security;
alter table public.comment_likes   enable row level security;
alter table public.bookmarks       enable row level security;
alter table public.notifications   enable row level security;
alter table public.content_reports enable row level security;

-- Suspended accounts can't write. (Admins set profiles.status in SQL.)
create or replace function public.can_post()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select status = 'active' from public.profiles where id = auth.uid()), false);
$$;
grant execute on function public.can_post() to authenticated;

-- Public social graph: anyone can see who follows whom, likes and reposts (like most social networks).
drop policy if exists "Follows are public" on public.follows;
create policy "Follows are public" on public.follows for select to anon, authenticated using (true);
drop policy if exists "Users follow as themselves" on public.follows;
create policy "Users follow as themselves" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and public.can_post());
drop policy if exists "Users unfollow as themselves" on public.follows;
create policy "Users unfollow as themselves" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

drop policy if exists "Org follows are public" on public.org_follows;
create policy "Org follows are public" on public.org_follows for select to anon, authenticated using (true);
drop policy if exists "Users manage their org follows" on public.org_follows;
create policy "Users manage their org follows" on public.org_follows for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Posts are public" on public.posts;
create policy "Posts are public" on public.posts for select to anon, authenticated using (true);
drop policy if exists "Users write their own posts" on public.posts;
create policy "Users write their own posts" on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_post());
drop policy if exists "Users edit their own posts" on public.posts;
create policy "Users edit their own posts" on public.posts for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
drop policy if exists "Authors and admins delete posts" on public.posts;
create policy "Authors and admins delete posts" on public.posts for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Likes are public" on public.post_likes;
create policy "Likes are public" on public.post_likes for select to anon, authenticated using (true);
drop policy if exists "Users like as themselves" on public.post_likes;
create policy "Users like as themselves" on public.post_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_post());
drop policy if exists "Users unlike as themselves" on public.post_likes;
create policy "Users unlike as themselves" on public.post_likes for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Reposts are public" on public.post_reposts;
create policy "Reposts are public" on public.post_reposts for select to anon, authenticated using (true);
drop policy if exists "Users repost as themselves" on public.post_reposts;
create policy "Users repost as themselves" on public.post_reposts for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_post());
drop policy if exists "Users undo their reposts" on public.post_reposts;
create policy "Users undo their reposts" on public.post_reposts for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Comments are public" on public.post_comments;
create policy "Comments are public" on public.post_comments for select to anon, authenticated using (true);
drop policy if exists "Users comment as themselves" on public.post_comments;
create policy "Users comment as themselves" on public.post_comments for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_post());
drop policy if exists "Authors and admins delete comments" on public.post_comments;
create policy "Authors and admins delete comments" on public.post_comments for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Comment likes are public" on public.comment_likes;
create policy "Comment likes are public" on public.comment_likes for select to anon, authenticated using (true);
drop policy if exists "Users manage their comment likes" on public.comment_likes;
create policy "Users manage their comment likes" on public.comment_likes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Bookmarks are private" on public.bookmarks;
create policy "Bookmarks are private" on public.bookmarks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Users read their notifications" on public.notifications;
create policy "Users read their notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "Users mark their notifications read" on public.notifications;
create policy "Users mark their notifications read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Users clear their notifications" on public.notifications;
create policy "Users clear their notifications" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users file reports" on public.content_reports;
create policy "Users file reports" on public.content_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');
drop policy if exists "Admins read and resolve reports" on public.content_reports;
create policy "Admins read and resolve reports" on public.content_reports for select to authenticated
  using (public.is_admin() or reporter_id = (select auth.uid()));
drop policy if exists "Admins update reports" on public.content_reports;
create policy "Admins update reports" on public.content_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Table privileges (RLS applies on top). Counters are not writable from the browser.
grant select on public.follows, public.org_follows, public.posts, public.post_likes, public.post_reposts,
  public.post_comments, public.comment_likes to anon, authenticated;
grant insert, delete on public.follows, public.org_follows, public.post_likes, public.post_reposts,
  public.comment_likes, public.bookmarks to authenticated;
grant select on public.bookmarks to authenticated;
grant insert (author_id, kind, body, media, link, raise_id, opportunity_id, category_slug, tags),
  update (body, media, link, category_slug, tags), delete on public.posts to authenticated;
grant insert (post_id, author_id, body), delete on public.post_comments to authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert (reporter_id, target_type, target_id, reason, details) on public.content_reports to authenticated;
grant update (status) on public.content_reports to authenticated;

-- ───────────── Counters + notifications (triggers) ─────────────
create or replace function public.notify(recipient uuid, k text, ttl text, bdy text, link text, post uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if recipient is null or recipient = auth.uid() then return; end if;  -- never notify yourself
  insert into public.notifications (user_id, actor_id, kind, title, body, href, post_id)
  values (recipient, auth.uid(), k, ttl, coalesce(bdy, ''), link, post);
end;
$$;
revoke all on function public.notify(uuid, text, text, text, text, uuid) from public, anon, authenticated;

create or replace function public.actor_name()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(name, ''), 'Someone') from public.profiles where id = auth.uid();
$$;
revoke all on function public.actor_name() from public, anon, authenticated;

create or replace function public.social_counters()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d int := case when tg_op = 'INSERT' then 1 else -1 end;
  r record;
  p record;
  who text;
begin
  if tg_op = 'INSERT' then r := new; else r := old; end if;
  if tg_table_name = 'follows' then
    update public.profiles set follower_count = greatest(0, follower_count + d) where id = r.followee_id;
    update public.profiles set following_count = greatest(0, following_count + d) where id = r.follower_id;
    if tg_op = 'INSERT' then
      who := public.actor_name();
      perform public.notify(r.followee_id, 'follow', who || ' followed you', '',
        '/u/' || coalesce((select username from public.profiles where id = r.follower_id), ''), null);
    end if;
  elsif tg_table_name = 'posts' then
    update public.profiles set post_count = greatest(0, post_count + d) where id = r.author_id;
  elsif tg_table_name = 'post_likes' then
    update public.posts set like_count = greatest(0, like_count + d) where id = r.post_id returning * into p;
    if tg_op = 'INSERT' and found then
      perform public.notify(p.author_id, 'like', public.actor_name() || ' liked your post', left(p.body, 120),
        '/posts/' || p.id, p.id);
    end if;
  elsif tg_table_name = 'post_reposts' then
    update public.posts set repost_count = greatest(0, repost_count + d) where id = r.post_id returning * into p;
    if tg_op = 'INSERT' and found then
      perform public.notify(p.author_id, 'repost', public.actor_name() || ' reposted your post', left(p.body, 120),
        '/posts/' || p.id, p.id);
    end if;
  elsif tg_table_name = 'post_comments' then
    update public.posts set comment_count = greatest(0, comment_count + d) where id = r.post_id returning * into p;
    if tg_op = 'INSERT' and found then
      perform public.notify(p.author_id, 'comment', public.actor_name() || ' commented on your post',
        left(r.body, 120), '/posts/' || p.id || '#comments', p.id);
    end if;
  elsif tg_table_name = 'comment_likes' then
    update public.post_comments set like_count = greatest(0, like_count + d) where id = r.comment_id;
  end if;
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['follows', 'posts', 'post_likes', 'post_reposts', 'post_comments', 'comment_likes'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_counters', t);
    execute format('create trigger %I after insert or delete on public.%I for each row execute function public.social_counters()',
                   t || '_counters', t);
  end loop;
end $$;

create or replace function public.posts_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists posts_touch_updated_at on public.posts;
create trigger posts_touch_updated_at before update on public.posts
  for each row execute function public.posts_touch_updated_at();

-- ───────────── Realtime: the notification bell updates live ─────────────
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ───────────── Storage: images in posts ("post-media" bucket) ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Post media owners list" on storage.objects;
create policy "Post media owners list" on storage.objects for select to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Post media owners upload" on storage.objects;
create policy "Post media owners upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Post media owners delete" on storage.objects;
create policy "Post media owners delete" on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ───────────── Backfill counters (safe to re-run) ─────────────
update public.profiles p set
  follower_count  = (select count(*) from public.follows f where f.followee_id = p.id),
  following_count = (select count(*) from public.follows f where f.follower_id = p.id),
  post_count      = (select count(*) from public.posts x where x.author_id = p.id);
