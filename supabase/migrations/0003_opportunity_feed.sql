-- Commonplace · 0003 · Phase 1: Opportunities Feed on Supabase
-- Run once in Supabase → SQL Editor, AFTER 0001 and 0002. Safe to re-run.
--
-- Tables: opportunity_sources, external_listings, listing_checks, listing_reports,
--         saved_opportunities, opportunity_events, audit_logs
-- Rules:  anyone can read approved listings from active sources; signed-in users manage their own saves
--         and can report; only admins (profiles.role = 'admin') see the queue, moderate and read metrics.
--         Every moderation change is written to audit_logs by a trigger, so it can't be skipped.

-- ───────────── Audit log (shared by later phases) ─────────────
create table if not exists public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users (id) on delete set null default auth.uid(),
  action      text not null,
  target_type text not null,
  target_id   text not null,
  reason      text,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists audit_logs_target_idx on public.audit_logs (target_type, target_id);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

alter table public.audit_logs enable row level security;
drop policy if exists "Admins read the audit log" on public.audit_logs;
create policy "Admins read the audit log" on public.audit_logs for select to authenticated using (public.is_admin());
-- No insert/update/delete policies: rows are written only by the security-definer triggers below.
revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;

-- ───────────── Sources ─────────────
create table if not exists public.opportunity_sources (
  id                text primary key default ('src-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  name              text not null check (char_length(name) between 2 and 80),
  domain            text not null,
  homepage          text not null check (homepage ~* '^https?://'),
  method            text not null check (method in ('api', 'feed', 'partner', 'manual')),
  -- The permission or terms that allow listing (Brief §6). Required.
  basis             text not null check (char_length(basis) >= 10),
  status            text not null default 'probation' check (status in ('trusted', 'probation', 'paused')),
  categories        text[] not null default '{}',
  check_every_hours int not null default 24 check (check_every_hours between 1 and 720),
  -- For method = 'feed': the RSS/Atom URL the feed worker reads. Defaults applied to new items.
  feed_url          text check (feed_url is null or feed_url ~* '^https?://'),
  default_type      text not null default 'grant',
  default_regions   text[] not null default '{global}',
  last_sync_at      timestamptz,
  added_at          timestamptz not null default now()
);

-- ───────────── Listings ─────────────
create table if not exists public.external_listings (
  id               uuid primary key default gen_random_uuid(),
  slug             text unique,
  source_id        text not null references public.opportunity_sources (id) on delete restrict,
  external_id      text,
  url              text not null check (url ~* '^https?://'),
  title            text not null check (char_length(title) between 3 and 200),
  organisation     text not null check (char_length(organisation) between 2 and 120),
  summary          text not null default '' check (char_length(summary) <= 400),
  description      text[] not null default '{}',
  type             text not null check (type in ('brand_campaign', 'sponsorship', 'partnership', 'grant',
                     'funding_initiative', 'scholarship', 'competition', 'job', 'internship', 'freelance',
                     'research', 'ambassador', 'affiliate', 'mentorship', 'training')),
  location         text not null default '',
  remote           boolean not null default false,
  regions          text[] not null default '{global}',
  eligibility      text[] not null default '{}',
  amount           jsonb,            -- { "min"?: number, "max": number, "currency": "NGN", "per"?: "month" }
  compensation     text,
  closes_at        date,             -- null = rolling / not stated
  posted_at        timestamptz not null default now(),
  fetched_at       timestamptz not null default now(),
  last_checked_at  timestamptz not null default now(),
  availability     text not null default 'active' check (availability in ('active', 'expired', 'unavailable')),
  category_slugs   text[] not null default '{}',
  skills           text[] not null default '{}',
  review           text not null default 'pending' check (review in ('pending', 'approved', 'rejected', 'duplicate')),
  review_reason    text,
  reviewed_by      uuid references auth.users (id) on delete set null,
  reviewed_at      timestamptz,
  removed_at       timestamptz,
  removed_reason   text,
  created_by       uuid references auth.users (id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (source_id, external_id)
);
create index if not exists external_listings_feed_idx on public.external_listings (review, availability, closes_at);
create index if not exists external_listings_source_idx on public.external_listings (source_id);

-- Slug ("ext-<title>-<6 chars>"), so detail pages live at /opportunities/ext-…; plus updated_at.
create or replace function public.external_listings_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := 'ext-' || left(trim(both '-' from regexp_replace(lower(new.title), '[^a-z0-9]+', '-', 'g')), 60)
                || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists external_listings_before_write on public.external_listings;
create trigger external_listings_before_write
  before insert or update on public.external_listings
  for each row execute function public.external_listings_before_write();

-- ───────────── Checks, reports, saves, events ─────────────
create table if not exists public.listing_checks (
  id           bigint generated always as identity primary key,
  listing_id   uuid not null references public.external_listings (id) on delete cascade,
  availability text not null check (availability in ('active', 'expired', 'unavailable')),
  http_status  int,
  checked_by   uuid references auth.users (id) on delete set null default auth.uid(), -- null = automated
  note         text,
  checked_at   timestamptz not null default now()
);
create index if not exists listing_checks_listing_idx on public.listing_checks (listing_id, checked_at desc);

create table if not exists public.listing_reports (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.external_listings (id) on delete cascade,
  reporter_id uuid references auth.users (id) on delete set null default auth.uid(),
  reason      text not null check (reason in ('inaccurate', 'expired', 'suspicious', 'fee', 'duplicate', 'other')),
  details     text check (char_length(details) <= 500),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists listing_reports_status_idx on public.listing_reports (status, created_at desc);

-- Saves cover both external listings (uuid) and Commonplace opportunities (e.g. "op4"), so the id is text.
create table if not exists public.saved_opportunities (
  user_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  opportunity_id text not null check (char_length(opportunity_id) <= 64),
  created_at     timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table if not exists public.opportunity_events (
  id             bigint generated always as identity primary key,
  type           text not null check (type in ('visit', 'view', 'save', 'outbound', 'report')),
  opportunity_id text check (char_length(opportunity_id) <= 64),
  external       boolean not null default false,
  user_id        uuid references auth.users (id) on delete set null default auth.uid(),
  anon_id        text check (char_length(anon_id) <= 64), -- random id kept in the browser for signed-out visitors
  created_at     timestamptz not null default now()
);
create index if not exists opportunity_events_created_idx on public.opportunity_events (created_at desc, type);

-- ───────────── Row Level Security ─────────────
alter table public.opportunity_sources enable row level security;
alter table public.external_listings   enable row level security;
alter table public.listing_checks      enable row level security;
alter table public.listing_reports     enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.opportunity_events  enable row level security;

-- Sources: public (the detail page shows where a listing came from and on what basis). Admins manage.
drop policy if exists "Sources are public" on public.opportunity_sources;
create policy "Sources are public" on public.opportunity_sources for select to anon, authenticated using (true);
drop policy if exists "Admins manage sources" on public.opportunity_sources;
create policy "Admins manage sources" on public.opportunity_sources for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Listings: everyone sees approved, not-removed listings from sources that aren't paused. Admins see everything.
drop policy if exists "Approved listings are public" on public.external_listings;
create policy "Approved listings are public" on public.external_listings for select to anon, authenticated
  using (
    (review = 'approved' and removed_at is null
      and exists (select 1 from public.opportunity_sources s where s.id = source_id and s.status <> 'paused'))
    or public.is_admin()
  );
drop policy if exists "Admins manage listings" on public.external_listings;
create policy "Admins manage listings" on public.external_listings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage checks" on public.listing_checks;
create policy "Admins manage checks" on public.listing_checks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Signed-in users report listings" on public.listing_reports;
create policy "Signed-in users report listings" on public.listing_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');
drop policy if exists "Reporters and admins read reports" on public.listing_reports;
create policy "Reporters and admins read reports" on public.listing_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());
drop policy if exists "Admins resolve reports" on public.listing_reports;
create policy "Admins resolve reports" on public.listing_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users manage their saves" on public.saved_opportunities;
create policy "Users manage their saves" on public.saved_opportunities for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Events: anyone may record; nobody but admins may read. A signed-in user can't log events as someone else.
drop policy if exists "Anyone records feed events" on public.opportunity_events;
create policy "Anyone records feed events" on public.opportunity_events for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
drop policy if exists "Admins read feed events" on public.opportunity_events;
create policy "Admins read feed events" on public.opportunity_events for select to authenticated
  using (public.is_admin());

-- Table privileges (RLS still applies on top).
grant select on public.opportunity_sources, public.external_listings to anon, authenticated;
grant insert, update, delete on public.opportunity_sources, public.external_listings to authenticated;
grant select, insert on public.listing_checks to authenticated;
grant select, insert, update on public.listing_reports to authenticated;
grant select, insert, delete on public.saved_opportunities to authenticated;
grant insert on public.opportunity_events to anon, authenticated;
grant select on public.opportunity_events to authenticated;

-- ───────────── Audit triggers: every moderation change is logged ─────────────
create or replace function public.audit_feed_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'external_listings' then
    if tg_op = 'INSERT' then
      insert into public.audit_logs (actor_id, action, target_type, target_id, meta)
      values (auth.uid(), 'listing.created', 'external_listing', new.id::text,
              jsonb_build_object('title', new.title, 'source', new.source_id, 'review', new.review));
    else
      if new.review is distinct from old.review then
        insert into public.audit_logs (actor_id, action, target_type, target_id, reason, meta)
        values (auth.uid(), 'listing.' || new.review, 'external_listing', new.id::text, new.review_reason,
                jsonb_build_object('title', new.title));
      end if;
      if new.availability is distinct from old.availability then
        insert into public.audit_logs (actor_id, action, target_type, target_id, meta)
        values (auth.uid(), 'listing.' || new.availability, 'external_listing', new.id::text,
                jsonb_build_object('title', new.title));
      end if;
      if new.removed_at is distinct from old.removed_at then
        insert into public.audit_logs (actor_id, action, target_type, target_id, reason, meta)
        values (auth.uid(), case when new.removed_at is null then 'listing.restored' else 'listing.removed' end,
                'external_listing', new.id::text, new.removed_reason, jsonb_build_object('title', new.title));
      end if;
    end if;
  elsif tg_table_name = 'opportunity_sources' then
    if tg_op = 'INSERT' then
      insert into public.audit_logs (actor_id, action, target_type, target_id, meta)
      values (auth.uid(), 'source.created', 'opportunity_source', new.id, jsonb_build_object('name', new.name));
    elsif new.status is distinct from old.status then
      insert into public.audit_logs (actor_id, action, target_type, target_id, meta)
      values (auth.uid(), 'source.' || new.status, 'opportunity_source', new.id, jsonb_build_object('name', new.name));
    end if;
  elsif tg_table_name = 'listing_reports' and new.status is distinct from old.status then
    insert into public.audit_logs (actor_id, action, target_type, target_id, meta)
    values (auth.uid(), 'report.' || new.status, 'listing_report', new.id::text,
            jsonb_build_object('listing', new.listing_id));
  end if;
  return new;
end;
$$;

drop trigger if exists audit_external_listings on public.external_listings;
create trigger audit_external_listings after insert or update on public.external_listings
  for each row execute function public.audit_feed_change();
drop trigger if exists audit_opportunity_sources on public.opportunity_sources;
create trigger audit_opportunity_sources after insert or update on public.opportunity_sources
  for each row execute function public.audit_feed_change();
drop trigger if exists audit_listing_reports on public.listing_reports;
create trigger audit_listing_reports after update on public.listing_reports
  for each row execute function public.audit_feed_change();

-- ───────────── Expiry: past-deadline listings are marked expired ─────────────
create or replace function public.expire_listings()
returns integer
language sql
security definer
set search_path = ''
as $$
  with expired as (
    update public.external_listings
       set availability = 'expired', last_checked_at = now()
     where availability = 'active' and closes_at is not null and closes_at < current_date
    returning 1
  )
  select count(*)::int from expired;
$$;
revoke all on function public.expire_listings() from public, anon, authenticated;

-- ───────────── Admin metrics (weekly success measures, Brief §8) ─────────────
-- Returns the last `num_weeks` weeks (Monday-start), oldest first. Admins only.
create or replace function public.feed_metrics(num_weeks int default 8)
returns table (week date, visits bigint, returning_visitors bigint, views bigint, saves bigint, outbound bigint, reports bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return query
  with ev as (
    select date_trunc('week', created_at)::date as wk, type,
           coalesce(user_id::text, anon_id) as visitor, created_at
      from public.opportunity_events
     where created_at >= date_trunc('week', now()) - make_interval(weeks => num_weeks - 1)
  ),
  first_seen as (
    select coalesce(user_id::text, anon_id) as visitor, min(created_at) as first_at
      from public.opportunity_events where type = 'visit' group by 1
  ),
  weeks_list as (
    select generate_series(date_trunc('week', now()) - make_interval(weeks => num_weeks - 1),
                           date_trunc('week', now()), interval '1 week')::date as wk
  )
  select w.wk,
         count(distinct e.visitor) filter (where e.type = 'visit'),
         count(distinct e.visitor) filter (where e.type = 'visit' and f.first_at < w.wk),
         count(*) filter (where e.type = 'view'),
         count(*) filter (where e.type = 'save'),
         count(*) filter (where e.type = 'outbound'),
         count(*) filter (where e.type = 'report')
    from weeks_list w
    left join ev e on e.wk = w.wk
    left join first_seen f on f.visitor = e.visitor
   group by w.wk
   order by w.wk;
end;
$$;
revoke all on function public.feed_metrics(int) from public, anon;
grant execute on function public.feed_metrics(int) to authenticated;

-- ───────────── Optional: run expiry every hour ─────────────
-- 1. Supabase → Integrations → Cron → enable (installs pg_cron).
-- 2. Then run:
--    select cron.schedule('expire-listings', '5 * * * *', $$ select public.expire_listings(); $$);
