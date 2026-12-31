-- Commonplace · 0008 · Star Radar + Shareable Raises
-- Run once in Supabase → SQL Editor, AFTER 0001–0007. Safe to re-run.
--
-- 1. Star Radar: a participation score on individual profiles.
--    • star_rules      — what earns stars, how many, and daily / weekly / lifetime caps (admins edit these).
--    • star_levels     — cumulative levels (Spark → Supernova); admins can rename or move thresholds.
--    • star_categories — the five radar axes and how many stars fill each one.
--    • star_events     — the ledger: one row per award (user, activity, source, points, time). Never written by the
--                        browser. Duplicate-proof (unique per user + activity + source) and reversible.
--    • star_totals     — cached score + per-axis breakdown, recomputed from the ledger.
--    Awards are made by database triggers AFTER the action is saved (post, comment, follow, Raise approval…), and
--    reversed when the action is undone or removed. Time on the site only counts through star_heartbeat(), which
--    credits at most one beat a minute and only after 10 active minutes in a day.
--    Stars represent participation only: they never affect Raise review, funding or ranking.
--
-- 2. Shareable Raises: privacy-conscious visit counts per Raise and referral source.
--    • raise_visits    — one row per (Raise, day, hashed anonymous visitor). No user ids, IPs or raw visitor ids.
--    • record_raise_visit() — called by the Raise page; ignores the creator's own visits and non-public Raises.
--    • raise_visit_stats()  — aggregate numbers for the creator (and admins) only.
--    • Approval notifications now link to the creator's Raise page with the share panel open.

-- ═════════════ 1. Star Radar ═════════════

create table if not exists public.star_categories (
  key     text primary key check (key in ('profile', 'posting', 'community', 'raises', 'consistency')),
  label   text not null check (char_length(label) between 2 and 30),
  full_at int  not null check (full_at between 1 and 100000),   -- stars needed to fill this radar axis
  sort    int  not null default 0
);
insert into public.star_categories (key, label, full_at, sort) values
  ('profile',     'Profile & work', 60,  1),
  ('posting',     'Posting',        90,  2),
  ('community',   'Community',      120, 3),
  ('raises',      'Raises',         60,  4),
  ('consistency', 'Showing up',     100, 5)
on conflict (key) do nothing;

create table if not exists public.star_rules (
  activity     text primary key,
  label        text not null check (char_length(label) between 3 and 60),
  description  text not null check (char_length(description) <= 200),
  category     text not null references public.star_categories (key),
  points       int  not null check (points between 0 and 100),
  daily_cap    int  check (daily_cap between 0 and 1000),      -- max awards per day (null = no daily cap)
  weekly_cap   int  check (weekly_cap between 0 and 1000),
  lifetime_cap int  check (lifetime_cap between 0 and 100000),
  enabled      boolean not null default true,
  sort         int  not null default 0,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null
);
insert into public.star_rules (activity, label, description, category, points, daily_cap, weekly_cap, lifetime_cap, sort) values
  ('profile_complete', 'Complete your profile',
   'Add a photo, headline, bio, at least one interest and one skill.', 'profile', 10, null, null, 1, 1),
  ('portfolio_item', 'Add work to your portfolio',
   'Each project with a title and a cover image, link or short description.', 'profile', 5, 3, null, 20, 2),
  ('post', 'Publish a post',
   'Posts with a photo or at least 40 characters. Repeated text doesn''t count.', 'posting', 3, 3, null, null, 3),
  ('comment', 'Leave a thoughtful comment',
   'Comments of 12+ characters on someone else''s post. Repeated text doesn''t count.', 'community', 2, 5, null, null, 4),
  ('engagement', 'Get likes and reposts',
   'When other people like or repost your posts. A small, capped bonus.', 'community', 1, 10, null, null, 5),
  ('follow', 'Follow creators and organisations',
   'Following someone new. Unfollowing removes the star.', 'community', 1, 5, null, 50, 6),
  ('raise_published', 'Get a Raise approved',
   'Once per Raise, when it passes review and goes live.', 'raises', 25, null, 2, null, 7),
  ('raise_update', 'Post a Raise update',
   'Keep supporters in the loop on a live Raise.', 'raises', 5, 1, 3, null, 8),
  ('active_day', 'Show up on a new day',
   'Use Commonplace on a day. Once a day, however long you stay.', 'consistency', 1, 1, null, null, 9),
  ('active_week', 'Active on 4 days in a week',
   'A bonus for coming back regularly.', 'consistency', 5, null, 1, null, 10),
  ('active_time', 'Spend 10 active minutes',
   'Time you are actively using the site. Idle or background tabs don''t count.', 'consistency', 2, 1, null, null, 11)
on conflict (activity) do nothing;

create table if not exists public.star_levels (
  level      int  primary key check (level between 1 and 50),
  name       text not null check (char_length(name) between 2 and 30),
  min_points int  not null unique check (min_points >= 0)
);
insert into public.star_levels (level, name, min_points) values
  (1, 'Spark', 0), (2, 'Glow', 20), (3, 'Shine', 60), (4, 'Bright', 150),
  (5, 'Radiant', 300), (6, 'Stellar', 600), (7, 'Supernova', 1000)
on conflict (level) do nothing;

create table if not exists public.star_events (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  activity        text not null references public.star_rules (activity) on update cascade,
  source_key      text not null check (char_length(source_key) <= 200),
  points          int  not null,
  created_at      timestamptz not null default now(),
  reversed_at     timestamptz,
  reversed_reason text check (char_length(reversed_reason) <= 300),
  unique (user_id, activity, source_key)
);
create index if not exists star_events_user_idx on public.star_events (user_id, created_at desc);
create index if not exists star_events_cap_idx on public.star_events (user_id, activity, created_at) where reversed_at is null;
create index if not exists star_events_recent_idx on public.star_events (created_at desc) where reversed_at is null;

create table if not exists public.star_totals (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  score      int   not null default 0,
  breakdown  jsonb not null default '{}'::jsonb,   -- { "profile": 15, "posting": 9, … }
  updated_at timestamptz not null default now()
);

-- Active-time heartbeats: one row per user per day.
create table if not exists public.star_presence (
  user_id   uuid not null references public.profiles (id) on delete cascade,
  day       date not null,
  beats     int  not null default 0,
  last_beat timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.star_categories enable row level security;
alter table public.star_rules      enable row level security;
alter table public.star_levels     enable row level security;
alter table public.star_events     enable row level security;
alter table public.star_totals     enable row level security;
alter table public.star_presence   enable row level security;

-- Rules, levels and axes are public so everyone can see how stars work. Only admins change them (via RPCs below).
drop policy if exists "Star config is public" on public.star_categories;
create policy "Star config is public" on public.star_categories for select to anon, authenticated using (true);
drop policy if exists "Star rules are public" on public.star_rules;
create policy "Star rules are public" on public.star_rules for select to anon, authenticated using (true);
drop policy if exists "Star levels are public" on public.star_levels;
create policy "Star levels are public" on public.star_levels for select to anon, authenticated using (true);
-- Scores and levels are public; the activity behind them is private to the member (and admins).
drop policy if exists "Star totals are public" on public.star_totals;
create policy "Star totals are public" on public.star_totals for select to anon, authenticated using (true);
drop policy if exists "Members see their own star events" on public.star_events;
create policy "Members see their own star events" on public.star_events for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
-- star_presence: no policies — only star_heartbeat() touches it.

revoke all on public.star_categories, public.star_rules, public.star_levels, public.star_events,
              public.star_totals, public.star_presence from anon, authenticated;
grant select on public.star_categories, public.star_rules, public.star_levels, public.star_totals to anon, authenticated;
grant select on public.star_events to authenticated;

-- ───────────── Ledger helpers (server-only) ─────────────

-- Level for a score: (level, name, min_points). Highest level whose threshold is reached.
create or replace function public.star_level_for(score int)
returns table (level int, name text, min_points int)
language sql
stable
set search_path = ''
as $$
  select l.level, l.name, l.min_points from public.star_levels l
  where l.min_points <= greatest(coalesce(score, 0), 0)
  order by l.min_points desc limit 1;
$$;
grant execute on function public.star_level_for(int) to anon, authenticated;

-- Recompute a member's cached total from the ledger; tell them when they reach a new level.
create or replace function public.star_refresh(uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_score int;
  new_score int;
  parts jsonb;
  old_level int;
  lv record;
begin
  select score into old_score from public.star_totals where user_id = uid;
  select coalesce(sum(c.pts), 0)::int, coalesce(jsonb_object_agg(c.category, c.pts), '{}'::jsonb)
    into new_score, parts
  from (select r.category, sum(e.points)::int pts
        from public.star_events e join public.star_rules r on r.activity = e.activity
        where e.user_id = uid and e.reversed_at is null
        group by r.category) c;
  insert into public.star_totals (user_id, score, breakdown, updated_at)
  values (uid, new_score, parts, now())
  on conflict (user_id) do update set score = excluded.score, breakdown = excluded.breakdown, updated_at = now();

  if coalesce(current_setting('commonplace.star_quiet', true), '') = 'on' then return; end if;
  select level into old_level from public.star_level_for(coalesce(old_score, 0));
  select * into lv from public.star_level_for(new_score);
  if lv.level is not null and lv.level > coalesce(old_level, 1) then
    insert into public.notifications (user_id, actor_id, kind, type, title, body, href)
    values (uid, null, 'system', 'system', 'You reached Level ' || lv.level || ' · ' || lv.name,
            'Your stars grow as you participate on Commonplace. ' || new_score || ' stars so far.', '/profile#stars');
  end if;
end;
$$;
revoke all on function public.star_refresh(uuid) from public, anon, authenticated;

-- Award one star event if the rule allows it. Returns the points awarded (0 when skipped).
-- Skips: disabled rule, organisations, suspended/restricted accounts, duplicates (even of reversed events, so
-- undo/redo can't farm), and anything over the daily / weekly / lifetime cap.
create or replace function public.star_award(uid uuid, act text, src text, at timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.star_rules;
  acct text;
  st text;
  n int;
begin
  if uid is null or src is null then return 0; end if;
  select * into r from public.star_rules where activity = act;
  if not found or not r.enabled or r.points <= 0 then return 0; end if;
  select account_type, status into acct, st from public.profiles where id = uid;
  if acct is distinct from 'individual' or st is distinct from 'active' then return 0; end if;

  -- Serialise awards per member + activity so parallel requests can't slip past a cap.
  perform pg_advisory_xact_lock(hashtext(uid::text || ':' || act));
  if exists (select 1 from public.star_events where user_id = uid and activity = act and source_key = src) then
    return 0;
  end if;
  if r.daily_cap is not null then
    select count(*) into n from public.star_events
    where user_id = uid and activity = act and reversed_at is null
      and created_at >= date_trunc('day', at) and created_at < date_trunc('day', at) + interval '1 day';
    if n >= r.daily_cap then return 0; end if;
  end if;
  if r.weekly_cap is not null then
    select count(*) into n from public.star_events
    where user_id = uid and activity = act and reversed_at is null
      and created_at >= date_trunc('week', at) and created_at < date_trunc('week', at) + interval '7 days';
    if n >= r.weekly_cap then return 0; end if;
  end if;
  if r.lifetime_cap is not null then
    select count(*) into n from public.star_events where user_id = uid and activity = act and reversed_at is null;
    if n >= r.lifetime_cap then return 0; end if;
  end if;

  insert into public.star_events (user_id, activity, source_key, points, created_at)
  values (uid, act, src, r.points, at)
  on conflict (user_id, activity, source_key) do nothing;
  if not found then return 0; end if;
  perform public.star_refresh(uid);
  return r.points;
end;
$$;
revoke all on function public.star_award(uuid, text, text, timestamptz) from public, anon, authenticated;

-- Reverse an award (action undone or removed). No-op when there's nothing to reverse.
create or replace function public.star_reverse(uid uuid, act text, src text, why text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.star_events set reversed_at = now(), reversed_reason = left(why, 300)
  where user_id = uid and activity = act and source_key = src and reversed_at is null;
  if found then perform public.star_refresh(uid); end if;
end;
$$;
revoke all on function public.star_reverse(uuid, text, text, text) from public, anon, authenticated;

-- ───────────── Award triggers ─────────────

-- Profile: completeness (once) + portfolio items (per item; removing an item reverses it).
create or replace function public.star_profile_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  old_ids text[];
  new_ids text[] := '{}';
  wid text;
begin
  if new.account_type <> 'individual' then return null; end if;
  if coalesce(new.avatar_url, '') <> '' and coalesce(trim(new.headline), '') <> '' and coalesce(trim(new.bio), '') <> ''
     and (cardinality(new.interests) > 0
          or (jsonb_typeof(new.details -> 'categories') = 'array' and jsonb_array_length(new.details -> 'categories') > 0))
     and jsonb_typeof(new.details -> 'skills') = 'array' and jsonb_array_length(new.details -> 'skills') > 0 then
    perform public.star_award(new.id, 'profile_complete', 'profile');
  end if;

  if jsonb_typeof(new.details -> 'portfolio') = 'array' then
    for item in select * from jsonb_array_elements(new.details -> 'portfolio') loop
      wid := item ->> 'id';
      continue when wid is null or coalesce(trim(item ->> 'title'), '') = '';
      new_ids := new_ids || wid;
      if coalesce(item ->> 'cover', '') <> '' or coalesce(item ->> 'link', '') <> ''
         or char_length(coalesce(trim(item ->> 'description'), '')) >= 20 then
        perform public.star_award(new.id, 'portfolio_item', 'work:' || wid);
      end if;
    end loop;
  end if;
  if tg_op = 'UPDATE' and jsonb_typeof(old.details -> 'portfolio') = 'array' then
    select coalesce(array_agg(e ->> 'id'), '{}') into old_ids from jsonb_array_elements(old.details -> 'portfolio') e;
    foreach wid in array old_ids loop
      if wid is not null and not (wid = any (new_ids)) then
        perform public.star_reverse(new.id, 'portfolio_item', 'work:' || wid, 'Portfolio item removed');
      end if;
    end loop;
  end if;
  return null;
end;
$$;
drop trigger if exists star_profile on public.profiles;
create trigger star_profile after insert or update of avatar_url, headline, bio, interests, details on public.profiles
  for each row execute function public.star_profile_trigger();

-- Posts: photo or 40+ characters, not a repeat of the author's own text from the last day.
create or replace function public.star_posts_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (cardinality(new.media) > 0 or char_length(trim(new.body)) >= 40)
       and not exists (select 1 from public.posts p
                       where p.author_id = new.author_id and p.id <> new.id
                         and lower(trim(p.body)) = lower(trim(new.body))
                         and p.created_at > new.created_at - interval '1 day') then
      perform public.star_award(new.author_id, 'post', 'post:' || new.id, new.created_at);
    end if;
    return null;
  end if;
  perform public.star_reverse(old.author_id, 'post', 'post:' || old.id, 'Post deleted');
  return null;
end;
$$;
drop trigger if exists star_posts on public.posts;
create trigger star_posts after insert or delete on public.posts
  for each row execute function public.star_posts_trigger();

-- Comments: on someone else's post, 12+ characters, not repeated text.
create or replace function public.star_comments_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  post_author uuid;
begin
  if tg_op = 'INSERT' then
    select author_id into post_author from public.posts where id = new.post_id;
    if post_author is distinct from new.author_id and char_length(trim(new.body)) >= 12
       and not exists (select 1 from public.post_comments c
                       where c.author_id = new.author_id and c.id <> new.id
                         and lower(trim(c.body)) = lower(trim(new.body))
                         and c.created_at > new.created_at - interval '1 day') then
      perform public.star_award(new.author_id, 'comment', 'comment:' || new.id, new.created_at);
    end if;
    return null;
  end if;
  perform public.star_reverse(old.author_id, 'comment', 'comment:' || old.id, 'Comment deleted');
  return null;
end;
$$;
drop trigger if exists star_comments on public.post_comments;
create trigger star_comments after insert or delete on public.post_comments
  for each row execute function public.star_comments_trigger();

-- Likes and reposts from other people give the post's author a small, capped bonus.
create or replace function public.star_engagement_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec record;
  post_author uuid;
  src text;
begin
  if tg_op = 'INSERT' then rec := new; else rec := old; end if;
  select author_id into post_author from public.posts where id = rec.post_id;
  if post_author is null or post_author = rec.user_id then return null; end if;
  src := (case when tg_table_name = 'post_likes' then 'like:' else 'repost:' end) || rec.user_id || ':' || rec.post_id;
  if tg_op = 'INSERT' then
    perform public.star_award(post_author, 'engagement', src, rec.created_at);
  else
    perform public.star_reverse(post_author, 'engagement', src, 'Engagement removed');
  end if;
  return null;
end;
$$;
drop trigger if exists star_likes on public.post_likes;
create trigger star_likes after insert or delete on public.post_likes
  for each row execute function public.star_engagement_trigger();
drop trigger if exists star_reposts on public.post_reposts;
create trigger star_reposts after insert or delete on public.post_reposts
  for each row execute function public.star_engagement_trigger();

-- Follows (people and organisations). Unfollowing reverses; re-following never re-awards.
create or replace function public.star_follow_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid;
  src text;
begin
  if tg_table_name = 'follows' then
    who := case when tg_op = 'INSERT' then new.follower_id else old.follower_id end;
    src := 'follow:' || case when tg_op = 'INSERT' then new.followee_id else old.followee_id end;
  else
    who := case when tg_op = 'INSERT' then new.user_id else old.user_id end;
    src := 'org:' || case when tg_op = 'INSERT' then new.org_id else old.org_id end;
  end if;
  if tg_op = 'INSERT' then
    perform public.star_award(who, 'follow', src, new.created_at);
  else
    perform public.star_reverse(who, 'follow', src, 'Unfollowed');
  end if;
  return null;
end;
$$;
drop trigger if exists star_follows on public.follows;
create trigger star_follows after insert or delete on public.follows
  for each row execute function public.star_follow_trigger();
drop trigger if exists star_org_follows on public.org_follows;
create trigger star_org_follows after insert or delete on public.org_follows
  for each row execute function public.star_follow_trigger();

-- Raises: awarded once when approved (pending → active); reversed if the Raise is later cancelled or rejected.
create or replace function public.star_raises_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and old.status = 'pending' then
    perform public.star_award(new.creator_id, 'raise_published', 'raise:' || new.id, coalesce(new.published_at, now()));
  elsif new.status in ('cancelled', 'rejected') and old.status not in ('cancelled', 'rejected') then
    perform public.star_reverse(new.creator_id, 'raise_published', 'raise:' || new.id, 'Raise removed');
  end if;
  return null;
end;
$$;
drop trigger if exists star_raises on public.raises;
create trigger star_raises after update of status on public.raises
  for each row execute function public.star_raises_trigger();

create or replace function public.star_raise_updates_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.star_award(new.author_id, 'raise_update', 'update:' || new.id, new.created_at);
  else
    perform public.star_reverse(old.author_id, 'raise_update', 'update:' || old.id, 'Update deleted');
  end if;
  return null;
end;
$$;
drop trigger if exists star_raise_updates on public.raise_updates;
create trigger star_raise_updates after insert or delete on public.raise_updates
  for each row execute function public.star_raise_updates_trigger();

-- ───────────── Active days + active time ─────────────
-- The browser calls this at most once a minute, only while the tab is visible AND the member has interacted in the
-- last minute. The server also ignores beats closer than 50 seconds apart, so refreshing or leaving a tab open
-- can't add stars: the first beat of a day counts as an active day; 10 credited beats = 10 active minutes.
create or replace function public.star_heartbeat()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  b int;
  days int;
begin
  if uid is null then return jsonb_build_object('ok', false); end if;
  insert into public.star_presence as p (user_id, day, beats, last_beat)
  values (uid, current_date, 1, now())
  on conflict (user_id, day) do update set beats = p.beats + 1, last_beat = now()
    where p.last_beat <= now() - interval '50 seconds'
  returning beats into b;
  if b is null then return jsonb_build_object('ok', true, 'credited', false); end if;

  perform public.star_award(uid, 'active_day', 'day:' || current_date);
  select count(*) into days from public.star_presence
  where user_id = uid and day >= date_trunc('week', current_date)::date and day <= current_date;
  if days >= 4 then
    perform public.star_award(uid, 'active_week', 'week:' || to_char(current_date, 'IYYY-IW'));
  end if;
  if b >= 10 then
    perform public.star_award(uid, 'active_time', 'time:' || current_date);
  end if;
  -- Housekeeping: presence older than 60 days isn't needed for any rule.
  delete from public.star_presence where user_id = uid and day < current_date - 60;
  return jsonb_build_object('ok', true, 'credited', true, 'beats', b);
end;
$$;
revoke all on function public.star_heartbeat() from public, anon;
grant execute on function public.star_heartbeat() to authenticated;

-- ───────────── Admin tools ─────────────

create or replace function public.admin_update_star_rule(
  act text, pts int, dcap int, wcap int, lcap int, en boolean
)
returns public.star_rules
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.star_rules;
  before jsonb;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if pts is null or pts < 0 or pts > 100 then raise exception 'Points must be between 0 and 100' using errcode = '22023'; end if;
  if (dcap is not null and dcap < 0) or (wcap is not null and wcap < 0) or (lcap is not null and lcap < 0) then
    raise exception 'Caps can''t be negative' using errcode = '22023';
  end if;
  select to_jsonb(s) into before from public.star_rules s where activity = act;
  if before is null then raise exception 'Unknown activity' using errcode = 'P0002'; end if;
  update public.star_rules
  set points = pts, daily_cap = dcap, weekly_cap = wcap, lifetime_cap = lcap, enabled = coalesce(en, true),
      updated_at = now(), updated_by = auth.uid()
  where activity = act returning * into r;
  perform public.audit('stars.rule_update', 'star_rule', act, null,
    jsonb_build_object('before', before - 'updated_at' - 'updated_by', 'after', to_jsonb(r) - 'updated_at' - 'updated_by'));
  return r;
end;
$$;
revoke all on function public.admin_update_star_rule(text, int, int, int, int, boolean) from public, anon;
grant execute on function public.admin_update_star_rule(text, int, int, int, int, boolean) to authenticated;

create or replace function public.admin_update_star_level(lvl int, nm text, minp int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if char_length(trim(coalesce(nm, ''))) < 2 then raise exception 'Give the level a name' using errcode = '22023'; end if;
  if lvl = 1 and minp <> 0 then raise exception 'Level 1 always starts at 0 stars' using errcode = '22023'; end if;
  if exists (select 1 from public.star_levels where level < lvl and min_points >= minp)
     or exists (select 1 from public.star_levels where level > lvl and min_points <= minp) then
    raise exception 'Each level needs more stars than the one before it' using errcode = '22023';
  end if;
  update public.star_levels set name = trim(nm), min_points = minp where level = lvl;
  if not found then raise exception 'Unknown level' using errcode = 'P0002'; end if;
  perform public.audit('stars.level_update', 'star_level', lvl::text, null, jsonb_build_object('name', trim(nm), 'min_points', minp));
end;
$$;
revoke all on function public.admin_update_star_level(int, text, int) from public, anon;
grant execute on function public.admin_update_star_level(int, text, int) to authenticated;

create or replace function public.admin_update_star_category(cat text, full_at_points int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if full_at_points is null or full_at_points < 1 then raise exception 'Must be at least 1 star' using errcode = '22023'; end if;
  update public.star_categories set full_at = full_at_points where key = cat;
  if not found then raise exception 'Unknown radar axis' using errcode = 'P0002'; end if;
  perform public.audit('stars.axis_update', 'star_category', cat, null, jsonb_build_object('full_at', full_at_points));
end;
$$;
revoke all on function public.admin_update_star_category(text, int) from public, anon;
grant execute on function public.admin_update_star_category(text, int) to authenticated;

-- Reverse a specific award (spam, fraud, gaming the system). The reason is shown to the member in their history.
create or replace function public.admin_reverse_star_event(eid bigint, why text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.star_events;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if char_length(trim(coalesce(why, ''))) < 5 then raise exception 'Give a reason (5+ characters)' using errcode = '22023'; end if;
  update public.star_events set reversed_at = now(), reversed_reason = left(trim(why), 300)
  where id = eid and reversed_at is null returning * into e;
  if not found then raise exception 'Already reversed or not found' using errcode = 'P0002'; end if;
  perform public.star_refresh(e.user_id);
  perform public.audit('stars.reverse', 'profile', e.user_id::text, trim(why),
                       jsonb_build_object('event', eid, 'activity', e.activity, 'points', e.points));
end;
$$;
revoke all on function public.admin_reverse_star_event(bigint, text) from public, anon;
grant execute on function public.admin_reverse_star_event(bigint, text) to authenticated;

-- Abuse monitoring: who earned the most stars recently.
create or replace function public.admin_star_top(days int default 7)
returns table (user_id uuid, name text, username text, avatar_url text, points int, events int, score int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select e.user_id, p.name, p.username, p.avatar_url, sum(e.points)::int, count(*)::int, coalesce(t.score, 0)
  from public.star_events e
  join public.profiles p on p.id = e.user_id
  left join public.star_totals t on t.user_id = e.user_id
  where e.reversed_at is null and e.created_at > now() - make_interval(days => greatest(1, least(days, 90)))
  group by e.user_id, p.name, p.username, p.avatar_url, t.score
  order by 5 desc limit 20;
end;
$$;
revoke all on function public.admin_star_top(int) from public, anon;
grant execute on function public.admin_star_top(int) to authenticated;

-- ═════════════ 2. Shareable Raises ═════════════

create table if not exists public.raise_visits (
  raise_id   uuid not null references public.raises (id) on delete cascade,
  day        date not null default current_date,
  visitor    text not null,      -- md5 of (raise id + day + anonymous browser id): not linkable to a person or across days
  source     text not null check (source in ('whatsapp', 'x', 'facebook', 'instagram', 'telegram', 'linkedin',
                                             'tiktok', 'email', 'search', 'commonplace', 'link', 'direct', 'other')),
  created_at timestamptz not null default now(),
  primary key (raise_id, day, visitor)
);
create index if not exists raise_visits_recent_idx on public.raise_visits (raise_id, created_at desc);
alter table public.raise_visits enable row level security;
revoke all on public.raise_visits from anon, authenticated;   -- no direct access; RPCs below only

-- One visit per anonymous visitor per Raise per day (the first source of the day wins). The creator's own visits,
-- non-public Raises and floods (> 2000 new visitors an hour for one Raise) are ignored.
create or replace function public.record_raise_visit(rid uuid, src text, vid text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  st text;
  s text := lower(coalesce(src, ''));
begin
  if vid is null or char_length(vid) not between 8 and 64 then return; end if;
  select creator_id, status into owner, st from public.raises where id = rid;
  if owner is null or not public.raise_is_public(st) or owner = auth.uid() then return; end if;
  if s not in ('whatsapp', 'x', 'facebook', 'instagram', 'telegram', 'linkedin', 'tiktok', 'email', 'search',
               'commonplace', 'link', 'direct', 'other') then
    s := 'other';
  end if;
  if (select count(*) from public.raise_visits where raise_id = rid and created_at > now() - interval '1 hour') >= 2000 then
    return;
  end if;
  insert into public.raise_visits (raise_id, day, visitor, source)
  values (rid, current_date, md5(rid::text || ':' || current_date || ':' || vid), s)
  on conflict do nothing;
end;
$$;
revoke all on function public.record_raise_visit(uuid, text, text) from public;
grant execute on function public.record_raise_visit(uuid, text, text) to anon, authenticated;

-- Aggregates only (no visitor-level data), for the creator and admins.
create or replace function public.raise_visit_stats(rid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  owner uuid;
  res jsonb;
begin
  select creator_id into owner from public.raises where id = rid;
  if owner is null then raise exception 'Raise not found' using errcode = 'P0002'; end if;
  if owner is distinct from auth.uid() and not public.is_admin() then
    raise exception 'Only the creator can see these numbers' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'total', (select count(*) from public.raise_visits where raise_id = rid),
    'last7', (select count(*) from public.raise_visits where raise_id = rid and day > current_date - 7),
    'today', (select count(*) from public.raise_visits where raise_id = rid and day = current_date),
    'by_source', coalesce((select jsonb_agg(jsonb_build_object('source', source, 'visits', n) order by n desc)
                           from (select source, count(*) n from public.raise_visits where raise_id = rid group by source) s),
                          '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d::date, 'visits', coalesce(v.n, 0)) order by d)
                       from generate_series(current_date - 13, current_date, interval '1 day') d
                       left join (select day, count(*) n from public.raise_visits where raise_id = rid group by day) v
                         on v.day = d::date),
                      '[]'::jsonb)
  ) into res;
  return res;
end;
$$;
revoke all on function public.raise_visit_stats(uuid) from public, anon;
grant execute on function public.raise_visit_stats(uuid) to authenticated;

-- Approval → the creator lands on their Raise page with the share panel open.
create or replace function public.review_raise(rid uuid, approve boolean, reason text default null)
returns public.raises
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.raises;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into r from public.raises where id = rid for update;
  if not found then raise exception 'Raise not found' using errcode = 'P0002'; end if;
  if r.status <> 'pending' then raise exception 'Only pending Raises can be reviewed' using errcode = '22023'; end if;
  if not approve and char_length(trim(coalesce(reason, ''))) < 10 then
    raise exception 'Give the creator a reason (10+ characters)' using errcode = '22023';
  end if;
  if approve and r.deadline <= current_date then
    raise exception 'The deadline has passed — reject and ask the creator to pick a new date' using errcode = '22023';
  end if;

  if approve then
    update public.raises set status = 'active', published_at = now(), decided_by = auth.uid(), reject_reason = null
    where id = rid returning * into r;
    perform public.raise_notify(r.creator_id, 'raise', 'Your Raise is live',
                                r.title || ' is now public. Copy your link and share it.',
                                '/my-raises/' || r.id || '?live=1');
  else
    update public.raises set status = 'rejected', decided_by = auth.uid(), reject_reason = trim(reason)
    where id = rid returning * into r;
    perform public.raise_notify(r.creator_id, 'raise', 'Changes needed on your Raise', trim(reason),
                                '/my-raises/' || r.id);
  end if;
  insert into public.audit_logs (action, target_type, target_id, reason, meta)
  values (case when approve then 'raise.approve' else 'raise.reject' end, 'raise', rid::text,
          case when approve then null else trim(reason) end, jsonb_build_object('title', r.title));
  return r;
end;
$$;
revoke all on function public.review_raise(uuid, boolean, text) from public, anon;
grant execute on function public.review_raise(uuid, boolean, text) to authenticated;

-- ═════════════ 3. Backfill stars from existing activity ═════════════
-- Replays past actions in time order so caps apply as if stars had existed all along. Quiet (no level-up
-- notifications) and idempotent: re-running skips anything already in the ledger.
do $$
declare
  ev record;
begin
  perform set_config('commonplace.star_quiet', 'on', true);
  for ev in
    select * from (
      select p.id uid, 'profile_complete' act, 'profile' src, p.updated_at at from public.profiles p
      where p.account_type = 'individual' and coalesce(p.avatar_url, '') <> '' and coalesce(trim(p.headline), '') <> ''
        and coalesce(trim(p.bio), '') <> ''
        and (cardinality(p.interests) > 0
             or (jsonb_typeof(p.details -> 'categories') = 'array' and jsonb_array_length(p.details -> 'categories') > 0))
        and jsonb_typeof(p.details -> 'skills') = 'array' and jsonb_array_length(p.details -> 'skills') > 0
      union all
      select p.id, 'portfolio_item', 'work:' || (w ->> 'id'), p.updated_at
      from public.profiles p, jsonb_array_elements(case when jsonb_typeof(p.details -> 'portfolio') = 'array'
                                                        then p.details -> 'portfolio' else '[]'::jsonb end) w
      where coalesce(trim(w ->> 'title'), '') <> '' and w ->> 'id' is not null
        and (coalesce(w ->> 'cover', '') <> '' or coalesce(w ->> 'link', '') <> ''
             or char_length(coalesce(trim(w ->> 'description'), '')) >= 20)
      union all
      select x.author_id, 'post', 'post:' || x.id, x.created_at from public.posts x
      where cardinality(x.media) > 0 or char_length(trim(x.body)) >= 40
      union all
      select c.author_id, 'comment', 'comment:' || c.id, c.created_at
      from public.post_comments c join public.posts x on x.id = c.post_id
      where x.author_id <> c.author_id and char_length(trim(c.body)) >= 12
      union all
      select x.author_id, 'engagement', 'like:' || l.user_id || ':' || l.post_id, l.created_at
      from public.post_likes l join public.posts x on x.id = l.post_id where x.author_id <> l.user_id
      union all
      select x.author_id, 'engagement', 'repost:' || rp.user_id || ':' || rp.post_id, rp.created_at
      from public.post_reposts rp join public.posts x on x.id = rp.post_id where x.author_id <> rp.user_id
      union all
      select f.follower_id, 'follow', 'follow:' || f.followee_id, f.created_at from public.follows f
      union all
      select o.user_id, 'follow', 'org:' || o.org_id, o.created_at from public.org_follows o
      union all
      select r.creator_id, 'raise_published', 'raise:' || r.id, r.published_at from public.raises r
      where r.published_at is not null and public.raise_is_public(r.status)
      union all
      select u.author_id, 'raise_update', 'update:' || u.id, u.created_at from public.raise_updates u
    ) all_events
    order by at
  loop
    perform public.star_award(ev.uid, ev.act, ev.src, coalesce(ev.at, now()));
  end loop;
end;
$$;
