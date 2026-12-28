-- Phase 3 — Raises on the real database.
--
-- Tables:  raises, raise_media, raise_breakdown, raise_evidence, raise_updates, raise_extensions,
--          raise_saves, contributions  (+ Storage buckets "raise-media" (public) and "raise-evidence" (private))
-- Rules:
--   • Creators build a draft, then submit it (draft → pending). Only admins publish (pending → active) or
--     reject with a reason (pending → rejected; the creator can edit and resubmit). Every decision is written
--     to audit_logs and the creator is notified.
--   • Status, slug timestamps and money totals are never writable from the browser.
--   • Totals (raised_minor, contributor_count) are derived from SUCCEEDED contributions by a trigger.
--     Contributions are inserted only by the payment webhook (service role) in Phase 4.
--   • Money is bigint minor units (cents). USD only at launch.
--   • One deadline extension per Raise, at most 7 days, approved by an admin; supporters are notified.
-- Safe to re-run.

-- ───────────── Raises ─────────────
create table if not exists public.raises (
  id                uuid primary key default gen_random_uuid(),
  creator_id        uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  slug              text unique,
  title             text not null default '' check (char_length(title) <= 80),
  excerpt           text not null default '' check (char_length(excerpt) <= 160),
  story             text not null default '' check (char_length(story) <= 20000),
  category_slug     text not null default '',
  tags              text[] not null default '{}',
  location          text not null default '' check (char_length(location) <= 120),
  currency          char(3) not null default 'USD' check (currency in ('USD')),
  goal_minor        bigint not null default 0 check (goal_minor between 0 and 1000000000),
  funding_model     text not null default 'fixed' check (funding_model in ('fixed', 'flexible')),
  flexible_outcome  text check (char_length(flexible_outcome) <= 1000),
  deadline          date,
  need_summary      text not null default '' check (char_length(need_summary) <= 2000),
  substitutions     text check (char_length(substitutions) <= 1000),
  status            text not null default 'draft'
                    check (status in ('draft', 'pending', 'active', 'completed', 'unsuccessful', 'rejected', 'cancelled')),
  reject_reason     text,
  featured          boolean not null default false,
  -- Derived from succeeded contributions (trigger below). Never written by the browser.
  raised_minor      bigint not null default 0,
  contributor_count int not null default 0,
  original_deadline date,                      -- set when an extension is approved
  submitted_at      timestamptz,
  published_at      timestamptz,
  decided_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists raises_creator_idx on public.raises (creator_id, created_at desc);
create index if not exists raises_public_idx on public.raises (status, published_at desc);
create index if not exists raises_category_idx on public.raises (category_slug) where status = 'active';

-- Public statuses: anyone may read these Raises (and their media, breakdown and updates).
create or replace function public.raise_is_public(s text)
returns boolean
language sql
immutable
as $$ select s in ('active', 'completed', 'unsuccessful') $$;

-- True when the signed-in user owns the Raise. Security definer so child-table policies don't recurse.
create or replace function public.owns_raise(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.raises where id = rid and creator_id = auth.uid()) $$;
grant execute on function public.owns_raise(uuid) to anon, authenticated;

-- Owner can still edit the content (draft, or rejected and being fixed for resubmission).
create or replace function public.raise_editable(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.raises
                 where id = rid and creator_id = auth.uid() and status in ('draft', 'rejected'));
$$;
grant execute on function public.raise_editable(uuid) to anon, authenticated;

create or replace function public.raise_visible(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.raises r
                 where r.id = rid
                   and (public.raise_is_public(r.status) or r.creator_id = auth.uid() or public.is_admin()));
$$;
grant execute on function public.raise_visible(uuid) to anon, authenticated;

-- Slug: "<title>-<6 chars of id>", kept in sync with the title while the Raise is still a draft.
-- Live Raises keep their slug so shared links never break.
create or replace function public.raises_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  base text;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or (new.status in ('draft', 'rejected') and new.title is distinct from old.title) or new.slug is null then
    base := trim(both '-' from left(lower(regexp_replace(coalesce(nullif(trim(new.title), ''), 'raise'), '[^a-zA-Z0-9]+', '-', 'g')), 60));
    new.slug := coalesce(nullif(base, ''), 'raise') || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  -- Once a Raise has been submitted, the creator may only polish the story and summary.
  -- Admins (and security-definer functions running as the table owner) are not restricted.
  if tg_op = 'UPDATE' and old.status not in ('draft', 'rejected') and not public.is_admin()
     and current_user in ('authenticated', 'anon') then
    if new.title is distinct from old.title or new.goal_minor is distinct from old.goal_minor
       or new.currency is distinct from old.currency or new.deadline is distinct from old.deadline
       or new.funding_model is distinct from old.funding_model or new.category_slug is distinct from old.category_slug
       or new.need_summary is distinct from old.need_summary or new.substitutions is distinct from old.substitutions
       or new.flexible_outcome is distinct from old.flexible_outcome then
      raise exception 'Only the summary and story can be changed after a Raise is submitted.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists raises_before_write on public.raises;
create trigger raises_before_write before insert or update on public.raises
  for each row execute function public.raises_before_write();

alter table public.raises enable row level security;
drop policy if exists "Public Raises are readable" on public.raises;
create policy "Public Raises are readable" on public.raises for select to anon, authenticated
  using (public.raise_is_public(status) or creator_id = (select auth.uid()) or public.is_admin());
drop policy if exists "Creators start drafts" on public.raises;
create policy "Creators start drafts" on public.raises for insert to authenticated
  with check (creator_id = (select auth.uid()) and status = 'draft' and public.can_post());
drop policy if exists "Creators edit their Raises" on public.raises;
create policy "Creators edit their Raises" on public.raises for update to authenticated
  using (creator_id = (select auth.uid()) and status in ('draft', 'rejected', 'pending', 'active'))
  with check (creator_id = (select auth.uid()));
drop policy if exists "Creators delete drafts" on public.raises;
create policy "Creators delete drafts" on public.raises for delete to authenticated
  using (creator_id = (select auth.uid()) and status = 'draft');

-- Column grants: status, slug, totals, featured and review fields are server-only.
revoke all on public.raises from anon, authenticated;
grant select on public.raises to anon, authenticated;
grant delete on public.raises to authenticated;
grant insert (title, excerpt, story, category_slug, tags, location, currency, goal_minor, funding_model,
              flexible_outcome, deadline, need_summary, substitutions)
  on public.raises to authenticated;
grant update (title, excerpt, story, category_slug, tags, location, currency, goal_minor, funding_model,
              flexible_outcome, deadline, need_summary, substitutions)
  on public.raises to authenticated;

-- ───────────── Media (images in the public "raise-media" bucket) ─────────────
create table if not exists public.raise_media (
  id         uuid primary key default gen_random_uuid(),
  raise_id   uuid not null references public.raises (id) on delete cascade,
  path       text not null check (char_length(path) <= 300),   -- object path, or an https URL
  sort       int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists raise_media_raise_idx on public.raise_media (raise_id, sort);

-- ───────────── Breakdown (where the money goes) ─────────────
create table if not exists public.raise_breakdown (
  id           uuid primary key default gen_random_uuid(),
  raise_id     uuid not null references public.raises (id) on delete cascade,
  label        text not null check (char_length(label) between 1 and 120),
  amount_minor bigint not null check (amount_minor between 0 and 1000000000),
  spec         text check (char_length(spec) <= 300),
  sort         int not null default 0
);
create index if not exists raise_breakdown_raise_idx on public.raise_breakdown (raise_id, sort);

-- ───────────── Evidence (private "raise-evidence" bucket; only the creator and admins see it) ─────────────
create table if not exists public.raise_evidence (
  id         uuid primary key default gen_random_uuid(),
  raise_id   uuid not null references public.raises (id) on delete cascade,
  kind       text not null check (kind in ('image', 'document', 'quote')),
  name       text not null check (char_length(name) between 1 and 200),
  path       text check (char_length(path) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists raise_evidence_raise_idx on public.raise_evidence (raise_id);

alter table public.raise_media enable row level security;
alter table public.raise_breakdown enable row level security;
alter table public.raise_evidence enable row level security;

drop policy if exists "Raise media follows the Raise" on public.raise_media;
create policy "Raise media follows the Raise" on public.raise_media for select to anon, authenticated
  using (public.raise_visible(raise_id));
drop policy if exists "Creators manage draft media" on public.raise_media;
create policy "Creators manage draft media" on public.raise_media for all to authenticated
  using (public.raise_editable(raise_id)) with check (public.raise_editable(raise_id));

drop policy if exists "Breakdown follows the Raise" on public.raise_breakdown;
create policy "Breakdown follows the Raise" on public.raise_breakdown for select to anon, authenticated
  using (public.raise_visible(raise_id));
drop policy if exists "Creators manage draft breakdown" on public.raise_breakdown;
create policy "Creators manage draft breakdown" on public.raise_breakdown for all to authenticated
  using (public.raise_editable(raise_id)) with check (public.raise_editable(raise_id));

drop policy if exists "Evidence is private" on public.raise_evidence;
create policy "Evidence is private" on public.raise_evidence for select to authenticated
  using (public.owns_raise(raise_id) or public.is_admin());
drop policy if exists "Creators manage draft evidence" on public.raise_evidence;
create policy "Creators manage draft evidence" on public.raise_evidence for all to authenticated
  using (public.raise_editable(raise_id)) with check (public.raise_editable(raise_id));

revoke all on public.raise_media, public.raise_breakdown, public.raise_evidence from anon, authenticated;
-- anon gets SELECT on evidence too so Raise pages can embed it in one request; RLS returns no rows to anyone
-- but the creator and admins (there is no anon policy).
grant select on public.raise_media, public.raise_breakdown, public.raise_evidence to anon, authenticated;
grant select, insert, update, delete on public.raise_media, public.raise_breakdown, public.raise_evidence to authenticated;

-- ───────────── Saves (follow a Raise; savers get its updates) ─────────────
create table if not exists public.raise_saves (
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  raise_id   uuid not null references public.raises (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, raise_id)
);
create index if not exists raise_saves_raise_idx on public.raise_saves (raise_id);
alter table public.raise_saves enable row level security;
drop policy if exists "Users see their saves" on public.raise_saves;
create policy "Users see their saves" on public.raise_saves for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "Users save public Raises" on public.raise_saves;
create policy "Users save public Raises" on public.raise_saves for insert to authenticated
  with check (user_id = (select auth.uid()) and public.raise_visible(raise_id));
drop policy if exists "Users unsave" on public.raise_saves;
create policy "Users unsave" on public.raise_saves for delete to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.raise_saves from anon, authenticated;
grant select, insert, delete on public.raise_saves to authenticated;

-- ───────────── Contributions (written only by the payment webhook — Phase 4) ─────────────
create table if not exists public.contributions (
  id           uuid primary key default gen_random_uuid(),
  raise_id     uuid not null references public.raises (id) on delete restrict,
  user_id      uuid references public.profiles (id) on delete set null,
  amount_minor bigint not null check (amount_minor > 0),
  fee_minor    bigint not null default 0 check (fee_minor >= 0),
  currency     char(3) not null default 'USD' check (currency in ('USD')),
  anonymous    boolean not null default false,
  message      text check (char_length(message) <= 500),
  status       text not null default 'pending' check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  psp_ref      text unique,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists contributions_raise_idx on public.contributions (raise_id, created_at desc);
create index if not exists contributions_user_idx on public.contributions (user_id, created_at desc);
alter table public.contributions enable row level security;
drop policy if exists "Contributors see their own" on public.contributions;
create policy "Contributors see their own" on public.contributions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin()
         or (status = 'succeeded' and public.owns_raise(raise_id)));
-- No insert/update/delete policies: the browser can never create or change a contribution.
revoke all on public.contributions from anon, authenticated;
grant select on public.contributions to authenticated;

-- Totals are always recomputed from succeeded contributions.
create or replace function public.refresh_raise_totals(rid uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.raises r set
    raised_minor      = coalesce((select sum(amount_minor) from public.contributions c
                                  where c.raise_id = rid and c.status = 'succeeded'), 0),
    contributor_count = coalesce((select count(distinct coalesce(c.user_id::text, c.id::text)) from public.contributions c
                                  where c.raise_id = rid and c.status = 'succeeded'), 0)
  where r.id = rid;
$$;
revoke all on function public.refresh_raise_totals(uuid) from public, anon, authenticated;

create or replace function public.contributions_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform public.refresh_raise_totals(old.raise_id); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform public.refresh_raise_totals(new.raise_id); end if;
  return null;
end;
$$;
drop trigger if exists contributions_totals on public.contributions;
create trigger contributions_totals after insert or update or delete on public.contributions
  for each row execute function public.contributions_totals();

-- ───────────── Updates (creator → supporters) ─────────────
create table if not exists public.raise_updates (
  id         uuid primary key default gen_random_uuid(),
  raise_id   uuid not null references public.raises (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  title      text not null check (char_length(title) between 3 and 120),
  body       text not null check (char_length(body) between 10 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists raise_updates_raise_idx on public.raise_updates (raise_id, created_at desc);
alter table public.raise_updates enable row level security;
drop policy if exists "Updates follow the Raise" on public.raise_updates;
create policy "Updates follow the Raise" on public.raise_updates for select to anon, authenticated
  using (public.raise_visible(raise_id));
drop policy if exists "Creators post updates on live Raises" on public.raise_updates;
create policy "Creators post updates on live Raises" on public.raise_updates for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_post() and exists (
    select 1 from public.raises r where r.id = raise_id and r.creator_id = (select auth.uid())
      and public.raise_is_public(r.status)));
drop policy if exists "Creators delete their updates" on public.raise_updates;
create policy "Creators delete their updates" on public.raise_updates for delete to authenticated
  using (author_id = (select auth.uid()));
revoke all on public.raise_updates from anon, authenticated;
grant select on public.raise_updates to anon, authenticated;
grant insert (raise_id, title, body), delete on public.raise_updates to authenticated;

-- ───────────── Extensions (one per Raise, ≤ 7 days, admin-approved) ─────────────
create table if not exists public.raise_extensions (
  id            uuid primary key default gen_random_uuid(),
  raise_id      uuid not null unique references public.raises (id) on delete cascade,  -- unique ⇒ one request ever
  old_deadline  date not null,
  new_deadline  date not null,
  reason        text not null check (char_length(reason) between 10 and 1000),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decision_note text,
  decided_by    uuid references auth.users (id) on delete set null,
  decided_at    timestamptz,
  created_at    timestamptz not null default now(),
  check (new_deadline > old_deadline and new_deadline <= old_deadline + 7)
);
alter table public.raise_extensions enable row level security;
drop policy if exists "Creators and admins see extensions" on public.raise_extensions;
-- Pending/declined requests: creator and admins only. Approved ones are public (the Raise page shows the new date
-- and reason, and supporters were notified).
create policy "Creators and admins see extensions" on public.raise_extensions for select to anon, authenticated
  using (public.owns_raise(raise_id) or public.is_admin()
         or (status = 'approved' and public.raise_visible(raise_id)));
-- Requests and decisions go through the functions below.
revoke all on public.raise_extensions from anon, authenticated;
grant select on public.raise_extensions to anon, authenticated;

-- ───────────── Notifications for Raises ─────────────
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('follow', 'like', 'comment', 'repost', 'system', 'raise'));

create or replace function public.raise_notify(recipient uuid, typ text, ttl text, bdy text, link text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if recipient is null or recipient = auth.uid() then return; end if;
  insert into public.notifications (user_id, actor_id, kind, type, title, body, href)
  values (recipient, auth.uid(), 'raise', typ, ttl, coalesce(bdy, ''), link);
end;
$$;
revoke all on function public.raise_notify(uuid, text, text, text, text) from public, anon, authenticated;

-- Supporters = people who saved the Raise + everyone with a succeeded contribution.
create or replace function public.notify_raise_supporters(rid uuid, typ text, ttl text, bdy text, link text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int := 0;
  u uuid;
begin
  for u in
    select user_id from public.raise_saves where raise_id = rid
    union
    select user_id from public.contributions where raise_id = rid and status = 'succeeded' and user_id is not null
  loop
    perform public.raise_notify(u, typ, ttl, bdy, link);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.notify_raise_supporters(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.raise_updates_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.raises;
begin
  select * into r from public.raises where id = new.raise_id;
  perform public.notify_raise_supporters(r.id, 'update', 'Update: ' || r.title, new.title, '/raises/' || r.slug || '?tab=updates');
  return null;
end;
$$;
drop trigger if exists raise_updates_notify on public.raise_updates;
create trigger raise_updates_notify after insert on public.raise_updates
  for each row execute function public.raise_updates_notify();

-- ───────────── Workflow functions ─────────────

-- Creator: draft/rejected → pending. Validates the whole Raise server-side.
create or replace function public.submit_raise(rid uuid)
returns public.raises
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.raises;
  total bigint;
begin
  select * into r from public.raises where id = rid for update;
  if not found or r.creator_id is distinct from auth.uid() then
    raise exception 'Raise not found' using errcode = 'P0002';
  end if;
  if r.status not in ('draft', 'rejected') then
    raise exception 'This Raise has already been submitted' using errcode = '22023';
  end if;
  if not public.can_post() then raise exception 'Your account can''t submit Raises right now' using errcode = '42501'; end if;
  if char_length(trim(r.title)) < 10 then raise exception 'Add a title (10+ characters)' using errcode = '22023'; end if;
  if char_length(trim(r.excerpt)) < 20 then raise exception 'Add a short summary (20+ characters)' using errcode = '22023'; end if;
  if char_length(trim(r.story)) < 120 then raise exception 'Tell supporters a bit more (120+ characters)' using errcode = '22023'; end if;
  if r.category_slug = '' then raise exception 'Choose a category' using errcode = '22023'; end if;
  if r.goal_minor < 10000 then raise exception 'The minimum target is $100' using errcode = '22023'; end if;
  if r.deadline is null or r.deadline <= current_date then raise exception 'The deadline must be in the future' using errcode = '22023'; end if;
  if r.deadline > current_date + 90 then raise exception 'Raises can run for at most 90 days' using errcode = '22023'; end if;
  if r.funding_model = 'flexible' and char_length(trim(coalesce(r.flexible_outcome, ''))) < 20 then
    raise exception 'Explain what a partial amount still achieves' using errcode = '22023';
  end if;
  if char_length(trim(r.need_summary)) < 20 then raise exception 'Describe exactly what''s needed' using errcode = '22023'; end if;
  if not exists (select 1 from public.raise_media where raise_id = rid) then
    raise exception 'Add at least one image' using errcode = '22023';
  end if;
  if not exists (select 1 from public.raise_evidence where raise_id = rid) then
    raise exception 'Add at least one piece of evidence' using errcode = '22023';
  end if;
  select coalesce(sum(amount_minor), 0) into total from public.raise_breakdown where raise_id = rid;
  if total = 0 then raise exception 'Add at least one breakdown item' using errcode = '22023'; end if;

  update public.raises set status = 'pending', submitted_at = now(), reject_reason = null
  where id = rid returning * into r;
  insert into public.audit_logs (action, target_type, target_id, meta)
  values ('raise.submit', 'raise', rid::text, jsonb_build_object('title', r.title));
  return r;
end;
$$;
revoke all on function public.submit_raise(uuid) from public, anon;
grant execute on function public.submit_raise(uuid) to authenticated;

-- Creator: pull a pending Raise back to draft to keep editing.
create or replace function public.withdraw_raise(rid uuid)
returns public.raises
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.raises;
begin
  update public.raises set status = 'draft', submitted_at = null
  where id = rid and creator_id = auth.uid() and status = 'pending'
  returning * into r;
  if not found then raise exception 'Only a Raise waiting for review can be withdrawn' using errcode = '22023'; end if;
  insert into public.audit_logs (action, target_type, target_id) values ('raise.withdraw', 'raise', rid::text);
  return r;
end;
$$;
revoke all on function public.withdraw_raise(uuid) from public, anon;
grant execute on function public.withdraw_raise(uuid) to authenticated;

-- Admin: approve (pending → active) or reject with a reason (pending → rejected).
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
    perform public.raise_notify(r.creator_id, 'raise', 'Your Raise is live', r.title || ' is now public. Share it!',
                                '/raises/' || r.slug);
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

-- Admin: take a live Raise down (e.g. after a report). Supporters are told.
create or replace function public.cancel_raise(rid uuid, reason text)
returns public.raises
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.raises;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if char_length(trim(coalesce(reason, ''))) < 10 then raise exception 'Give a reason (10+ characters)' using errcode = '22023'; end if;
  update public.raises set status = 'cancelled', decided_by = auth.uid(), reject_reason = trim(reason)
  where id = rid and status in ('pending', 'active') returning * into r;
  if not found then raise exception 'Only pending or live Raises can be cancelled' using errcode = '22023'; end if;
  perform public.raise_notify(r.creator_id, 'raise', 'Your Raise was cancelled', trim(reason), '/my-raises/' || r.id);
  perform public.notify_raise_supporters(r.id, 'raise', 'A Raise you follow was cancelled', r.title, '/saved');
  insert into public.audit_logs (action, target_type, target_id, reason) values ('raise.cancel', 'raise', rid::text, trim(reason));
  return r;
end;
$$;
revoke all on function public.cancel_raise(uuid, text) from public, anon;
grant execute on function public.cancel_raise(uuid, text) to authenticated;

-- Creator: ask for one extension of up to 7 days on a live Raise.
create or replace function public.request_raise_extension(rid uuid, new_deadline date, reason text)
returns public.raise_extensions
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.raises;
  e public.raise_extensions;
begin
  select * into r from public.raises where id = rid;
  if not found or r.creator_id is distinct from auth.uid() then raise exception 'Raise not found' using errcode = 'P0002'; end if;
  if r.status <> 'active' then raise exception 'Only live Raises can be extended' using errcode = '22023'; end if;
  if r.deadline < current_date then raise exception 'This Raise has already ended' using errcode = '22023'; end if;
  if exists (select 1 from public.raise_extensions where raise_id = rid) then
    raise exception 'A Raise can only be extended once' using errcode = '23505';
  end if;
  if new_deadline <= r.deadline or new_deadline > r.deadline + 7 then
    raise exception 'Pick a new end date up to 7 days after the current one' using errcode = '22023';
  end if;
  if char_length(trim(coalesce(reason, ''))) < 10 then raise exception 'Explain why (10+ characters)' using errcode = '22023'; end if;
  insert into public.raise_extensions (raise_id, old_deadline, new_deadline, reason)
  values (rid, r.deadline, new_deadline, trim(reason)) returning * into e;
  insert into public.audit_logs (action, target_type, target_id, reason, meta)
  values ('raise.extension_request', 'raise', rid::text, trim(reason), jsonb_build_object('new_deadline', new_deadline));
  return e;
end;
$$;
revoke all on function public.request_raise_extension(uuid, date, text) from public, anon;
grant execute on function public.request_raise_extension(uuid, date, text) to authenticated;

-- Admin: approve or decline. Approval moves the deadline and tells the creator and supporters.
create or replace function public.decide_raise_extension(eid uuid, approve boolean, note text default null)
returns public.raise_extensions
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.raise_extensions;
  r public.raises;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into e from public.raise_extensions where id = eid for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if e.status <> 'pending' then raise exception 'This request has already been decided' using errcode = '22023'; end if;
  select * into r from public.raises where id = e.raise_id;

  update public.raise_extensions set status = case when approve then 'approved' else 'declined' end,
    decision_note = nullif(trim(coalesce(note, '')), ''), decided_by = auth.uid(), decided_at = now()
  where id = eid returning * into e;

  if approve then
    if r.status <> 'active' then raise exception 'The Raise is no longer live' using errcode = '22023'; end if;
    update public.raises set original_deadline = coalesce(original_deadline, deadline), deadline = e.new_deadline
    where id = r.id;
    perform public.raise_notify(r.creator_id, 'raise', 'Extension approved',
      'Your Raise now ends on ' || to_char(e.new_deadline, 'DD Mon YYYY') || '.', '/my-raises/' || r.id);
    perform public.notify_raise_supporters(r.id, 'raise', 'Deadline extended: ' || r.title,
      'Now ends on ' || to_char(e.new_deadline, 'DD Mon YYYY') || '. ' || e.reason, '/raises/' || r.slug);
  else
    perform public.raise_notify(r.creator_id, 'raise', 'Extension declined',
      coalesce(nullif(trim(coalesce(note, '')), ''), 'Your Raise keeps its original end date.'), '/my-raises/' || r.id);
  end if;
  insert into public.audit_logs (action, target_type, target_id, reason, meta)
  values (case when approve then 'raise.extension_approve' else 'raise.extension_decline' end, 'raise', r.id::text,
          nullif(trim(coalesce(note, '')), ''), jsonb_build_object('new_deadline', e.new_deadline));
  return e;
end;
$$;
revoke all on function public.decide_raise_extension(uuid, boolean, text) from public, anon;
grant execute on function public.decide_raise_extension(uuid, boolean, text) to authenticated;

-- Close Raises whose deadline has passed. Fixed: completed only if the target was met.
-- Flexible: completed if anything was raised. Run daily (pg_cron, see docs/phase-3-setup.md); safe to call often.
create or replace function public.close_ended_raises()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  with ended as (
    update public.raises set status = case
        when funding_model = 'fixed' and raised_minor >= goal_minor and goal_minor > 0 then 'completed'
        when funding_model = 'flexible' and raised_minor > 0 then 'completed'
        else 'unsuccessful' end
    where status = 'active' and deadline < current_date
    returning id, status
  )
  select count(*) into n from ended;
  return n;
end;
$$;
revoke all on function public.close_ended_raises() from public, anon, authenticated;

-- ───────────── Supporter leaderboard (counts only, never amounts; anonymous gifts excluded) ─────────────
create or replace function public.supporter_leaderboard(lim int default 50)
returns table (user_id uuid, raises_backed bigint, contributions bigint, first_backed timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.user_id, count(distinct c.raise_id), count(*), min(c.created_at)
  from public.contributions c
  join public.profiles p on p.id = c.user_id and p.status = 'active'
  where c.status = 'succeeded' and not c.anonymous and c.user_id is not null
  group by c.user_id
  order by 2 desc, 3 desc, 4 asc
  limit least(greatest(lim, 1), 200);
$$;
grant execute on function public.supporter_leaderboard(int) to anon, authenticated;

-- ───────────── Storage ─────────────
-- Public images shown on the Raise page: "<uid>/<raise id>/<file>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('raise-media', 'raise-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Private evidence (quotes, receipts, documents): only the creator and admins can read it, via signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('raise-evidence', 'raise-evidence', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf',
              'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Raise media owners list" on storage.objects;
create policy "Raise media owners list" on storage.objects for select to authenticated
  using (bucket_id = 'raise-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Raise media owners upload" on storage.objects;
create policy "Raise media owners upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'raise-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Raise media owners delete" on storage.objects;
create policy "Raise media owners delete" on storage.objects for delete to authenticated
  using (bucket_id = 'raise-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Evidence owners and admins read" on storage.objects;
create policy "Evidence owners and admins read" on storage.objects for select to authenticated
  using (bucket_id = 'raise-evidence'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
drop policy if exists "Evidence owners upload" on storage.objects;
create policy "Evidence owners upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'raise-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Evidence owners delete" on storage.objects;
create policy "Evidence owners delete" on storage.objects for delete to authenticated
  using (bucket_id = 'raise-evidence' and (storage.foldername(name))[1] = (select auth.uid())::text);
