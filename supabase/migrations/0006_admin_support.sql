-- 0006 — Admin console on real data + support tickets
--
-- Run after 0001–0005 in the Supabase SQL editor. Safe to re-run.
--
--  1. Support tickets: members open tickets and reply; admins reply and resolve. Staff replies notify the member.
--  2. Admin user management: list members (with sign-in email), restrict / suspend / reinstate, mark identity
--     verified or declined. Every action is audited and the member is notified.
--  3. Reports: Raises can now be reported too; admins move reports through open → investigating →
--     actioned / dismissed with a note (audited).
--  4. admin_metrics(): counts and a daily series for the admin overview and analytics pages.
--
-- Everything admin-only checks public.is_admin() inside a security-definer function; nothing here is writable
-- directly from the browser except what RLS below allows.

-- ───────────── Notification kinds used below ─────────────
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('follow', 'like', 'comment', 'repost', 'system', 'raise', 'support', 'account'));

create or replace function public.admin_notify(recipient uuid, k text, typ text, ttl text, bdy text, link text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if recipient is null or recipient = auth.uid() then return; end if;
  insert into public.notifications (user_id, actor_id, kind, type, title, body, href)
  values (recipient, auth.uid(), k, typ, ttl, coalesce(bdy, ''), link);
end;
$$;
revoke all on function public.admin_notify(uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function public.audit(act text, ttype text, tid text, why text, extra jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, target_type, target_id, reason, meta)
  values (auth.uid(), act, ttype, tid, why, coalesce(extra, '{}'::jsonb));
$$;
revoke all on function public.audit(text, text, text, text, jsonb) from public, anon, authenticated;

-- ═════════════ 1. Support tickets ═════════════
create table if not exists public.support_tickets (
  id              uuid primary key default gen_random_uuid(),
  ref             bigint generated always as identity (start with 1001),   -- shown as T-1001
  requester_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  category        text not null check (category in ('raises', 'contributions', 'payouts', 'account', 'report', 'other')),
  subject         text not null check (char_length(subject) between 5 and 120),
  status          text not null default 'open' check (status in ('open', 'awaiting_reply', 'resolved')),
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index if not exists support_tickets_requester_idx on public.support_tickets (requester_id, last_message_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status, last_message_at desc);

create table if not exists public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references public.support_tickets (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null default auth.uid(),
  from_staff boolean not null default false,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

alter table public.support_tickets  enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "Requesters and admins read tickets" on public.support_tickets;
create policy "Requesters and admins read tickets" on public.support_tickets for select to authenticated
  using (requester_id = (select auth.uid()) or public.is_admin());
drop policy if exists "Requesters and admins read messages" on public.support_messages;
create policy "Requesters and admins read messages" on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id
                 and (t.requester_id = (select auth.uid()) or public.is_admin())));
-- No write policies: tickets and messages are written only through the functions below.
revoke all on public.support_tickets, public.support_messages from anon, authenticated;
grant select on public.support_tickets, public.support_messages to authenticated;

create or replace function public.open_support_ticket(cat text, subj text, msg text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  tid uuid;
begin
  if uid is null then raise exception 'Sign in to contact support' using errcode = '42501'; end if;
  if char_length(trim(coalesce(msg, ''))) < 20 then
    raise exception 'Describe the issue (20+ characters)' using errcode = '22023';
  end if;
  if (select count(*) from public.support_tickets
      where requester_id = uid and created_at > now() - interval '1 day') >= 5 then
    raise exception 'You''ve opened several tickets today. Reply on an existing ticket instead.' using errcode = '42501';
  end if;
  insert into public.support_tickets (requester_id, category, subject)
  values (uid, cat, trim(subj)) returning id into tid;
  insert into public.support_messages (ticket_id, author_id, from_staff, body) values (tid, uid, false, trim(msg));
  return tid;
end;
$$;
revoke all on function public.open_support_ticket(text, text, text) from public, anon;
grant execute on function public.open_support_ticket(text, text, text) to authenticated;

create or replace function public.reply_support_ticket(tid uuid, msg text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t public.support_tickets;
  staff boolean;
begin
  select * into t from public.support_tickets where id = tid;
  if not found or uid is null or (t.requester_id <> uid and not public.is_admin()) then
    raise exception 'Ticket not found' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(msg, ''))) = 0 then raise exception 'Write a reply first' using errcode = '22023'; end if;
  staff := t.requester_id <> uid;  -- an admin answering someone else's ticket
  insert into public.support_messages (ticket_id, author_id, from_staff, body) values (tid, uid, staff, trim(msg));
  update public.support_tickets
     set status = case when staff then 'awaiting_reply' else 'open' end, last_message_at = now()
   where id = tid;
  if staff then
    perform public.admin_notify(t.requester_id, 'support', 'system', 'Support replied to your ticket',
      'T-' || t.ref || ' · ' || t.subject, '/support/' || tid);
  end if;
end;
$$;
revoke all on function public.reply_support_ticket(uuid, text) from public, anon;
grant execute on function public.reply_support_ticket(uuid, text) to authenticated;

create or replace function public.set_support_ticket_status(tid uuid, st text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
  admin boolean := public.is_admin();
begin
  select * into t from public.support_tickets where id = tid;
  if not found or (t.requester_id <> auth.uid() and not admin) then
    raise exception 'Ticket not found' using errcode = '42501';
  end if;
  if st not in ('open', 'resolved') then raise exception 'Unknown status' using errcode = '22023'; end if;
  update public.support_tickets set status = st where id = tid;
  if admin and t.requester_id <> auth.uid() then
    perform public.audit('support.' || st, 'support_ticket', tid::text, null, jsonb_build_object('ref', t.ref));
    if st = 'resolved' then
      perform public.admin_notify(t.requester_id, 'support', 'system', 'Your support ticket was resolved',
        'T-' || t.ref || ' · ' || t.subject || '. Reply to reopen it.', '/support/' || tid);
    end if;
  end if;
end;
$$;
revoke all on function public.set_support_ticket_status(uuid, text) from public, anon;
grant execute on function public.set_support_ticket_status(uuid, text) to authenticated;

-- ═════════════ 2. Admin user management ═════════════
create or replace function public.admin_list_users(uid uuid default null)
returns table (
  id uuid, name text, username text, email text, avatar_url text, country text, location text,
  role text, status text, verification text, onboarded boolean, created_at timestamptz,
  last_sign_in_at timestamptz, raises_count bigint, posts_count bigint, open_reports bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select p.id, p.name, p.username, u.email::text, p.avatar_url, p.country, p.location,
           p.role, p.status, p.verification, p.onboarded, p.created_at, u.last_sign_in_at,
           (select count(*) from public.raises r where r.creator_id = p.id and r.status <> 'draft'),
           (select count(*) from public.posts po where po.author_id = p.id),
           (select count(*) from public.content_reports c
             where c.target_type = 'profile' and c.target_id = p.id::text and c.status in ('open', 'investigating'))
      from public.profiles p
      join auth.users u on u.id = p.id
     where uid is null or p.id = uid
     order by p.created_at desc;
end;
$$;
revoke all on function public.admin_list_users(uuid) from public, anon;
grant execute on function public.admin_list_users(uuid) to authenticated;

create or replace function public.admin_set_user_status(uid uuid, new_status text, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old text;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if uid = auth.uid() then raise exception 'You can''t change your own account status' using errcode = '42501'; end if;
  if new_status not in ('active', 'restricted', 'suspended') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;
  if char_length(trim(coalesce(reason, ''))) < 5 then
    raise exception 'Give a reason (5+ characters)' using errcode = '22023';
  end if;
  select status into old from public.profiles where id = uid;
  if not found then raise exception 'User not found' using errcode = '22023'; end if;
  if old = new_status then return; end if;
  update public.profiles set status = new_status where id = uid;
  perform public.audit('user.' || case new_status when 'active' then 'reinstated' else new_status end,
                       'user', uid::text, trim(reason), jsonb_build_object('from', old, 'to', new_status));
  perform public.admin_notify(uid, 'account', 'system',
    case new_status
      when 'active' then 'Your account has been reinstated'
      when 'restricted' then 'Your account has been restricted'
      else 'Your account has been suspended' end,
    case new_status
      when 'active' then 'You have full access again.'
      else 'Reason: ' || trim(reason) || '. Contact support if you think this is a mistake.' end,
    case new_status when 'active' then '/dashboard' else '/support/new' end);
end;
$$;
revoke all on function public.admin_set_user_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_user_status(uuid, text, text) to authenticated;

create or replace function public.admin_set_verification(uid uuid, verified boolean, reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if not verified and char_length(trim(coalesce(reason, ''))) < 5 then
    raise exception 'Give a reason (5+ characters)' using errcode = '22023';
  end if;
  update public.profiles set verification = case when verified then 'verified' else 'unverified' end where id = uid;
  if not found then raise exception 'User not found' using errcode = '22023'; end if;
  perform public.audit(case when verified then 'user.verified' else 'user.verification_declined' end,
                       'user', uid::text, nullif(trim(coalesce(reason, '')), ''));
  perform public.admin_notify(uid, 'account', 'system',
    case when verified then 'Your identity is verified' else 'Your verification was declined' end,
    case when verified then 'A verified badge now shows on your profile.'
         else 'Reason: ' || trim(reason) || '. You can submit again.' end,
    '/settings');
end;
$$;
revoke all on function public.admin_set_verification(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_verification(uuid, boolean, text) to authenticated;

-- ═════════════ 3. Reports: Raises too, with a reviewed lifecycle ═════════════
alter table public.content_reports drop constraint if exists content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type in ('post', 'comment', 'profile', 'raise'));
alter table public.content_reports drop constraint if exists content_reports_status_check;
alter table public.content_reports add constraint content_reports_status_check
  check (status in ('open', 'investigating', 'dismissed', 'actioned'));
alter table public.content_reports add column if not exists resolution  text check (char_length(resolution) <= 500);
alter table public.content_reports add column if not exists resolved_by uuid references auth.users (id) on delete set null;
alter table public.content_reports add column if not exists resolved_at timestamptz;
create index if not exists content_reports_status_idx on public.content_reports (status, created_at desc);

-- Status changes go through admin_update_report (audited); drop the direct column grant from 0004.
revoke update on public.content_reports from authenticated;

create or replace function public.admin_update_report(rid uuid, st text, note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content_reports;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if st not in ('open', 'investigating', 'dismissed', 'actioned') then
    raise exception 'Unknown status' using errcode = '22023';
  end if;
  if st in ('dismissed', 'actioned') and char_length(trim(coalesce(note, ''))) < 5 then
    raise exception 'Record the outcome (5+ characters)' using errcode = '22023';
  end if;
  select * into r from public.content_reports where id = rid;
  if not found then raise exception 'Report not found' using errcode = '22023'; end if;
  update public.content_reports
     set status = st,
         resolution = case when st in ('dismissed', 'actioned') then trim(note) else resolution end,
         resolved_by = case when st in ('dismissed', 'actioned') then auth.uid() else null end,
         resolved_at = case when st in ('dismissed', 'actioned') then now() else null end
   where id = rid;
  perform public.audit('report.' || st, 'report', rid::text, nullif(trim(coalesce(note, '')), ''),
                       jsonb_build_object('target_type', r.target_type, 'target_id', r.target_id));
end;
$$;
revoke all on function public.admin_update_report(uuid, text, text) from public, anon;
grant execute on function public.admin_update_report(uuid, text, text) to authenticated;

-- ═════════════ 4. Admin metrics ═════════════
create or replace function public.admin_metrics(num_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d int := least(greatest(coalesce(num_days, 30), 7), 180);
  totals jsonb;
  daily jsonb;
  by_category jsonb;
  by_country jsonb;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members',               (select count(*) from public.profiles),
    'members_new_7d',        (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'members_restricted',    (select count(*) from public.profiles where status <> 'active'),
    'pending_verifications', (select count(*) from public.profiles where verification = 'pending'),
    'posts',                 (select count(*) from public.posts),
    'posts_7d',              (select count(*) from public.posts where created_at > now() - interval '7 days'),
    'raises_pending',        (select count(*) from public.raises where status = 'pending'),
    'raises_live',           (select count(*) from public.raises where status = 'active'),
    'raises_completed',      (select count(*) from public.raises where status = 'completed'),
    'raises_unsuccessful',   (select count(*) from public.raises where status = 'unsuccessful'),
    'raised_usd_minor',      (select coalesce(sum(raised_minor), 0) from public.raises where status in ('active', 'completed', 'unsuccessful')),
    'contributions',         (select coalesce(sum(contributor_count), 0) from public.raises),
    'avg_funded_pct',        (select coalesce(round(avg(least(100, raised_minor * 100.0 / nullif(goal_minor, 0)))), 0)
                                from public.raises where status in ('active', 'completed', 'unsuccessful')),
    'extensions_pending',    (select count(*) from public.raise_extensions where status = 'pending'),
    'open_reports',          (select count(*) from public.content_reports where status in ('open', 'investigating')),
    'open_listing_reports',  (select count(*) from public.listing_reports where status = 'open'),
    'open_tickets',          (select count(*) from public.support_tickets where status = 'open')
  ) into totals;

  select coalesce(jsonb_agg(jsonb_build_object(
           'day', g.day::date,
           'signups', (select count(*) from public.profiles p where p.created_at >= g.day and p.created_at < g.day + interval '1 day'),
           'posts',   (select count(*) from public.posts p where p.created_at >= g.day and p.created_at < g.day + interval '1 day'),
           'raises',  (select count(*) from public.raises r where r.submitted_at >= g.day and r.submitted_at < g.day + interval '1 day')
         ) order by g.day), '[]'::jsonb)
    into daily
    from generate_series(date_trunc('day', now()) - make_interval(days => d - 1), date_trunc('day', now()), interval '1 day') as g(day);

  select coalesce(jsonb_agg(jsonb_build_object('slug', c.category_slug, 'raises', c.n, 'contributions', c.k) order by c.n desc), '[]'::jsonb)
    into by_category
    from (select category_slug, count(*) as n, coalesce(sum(contributor_count), 0) as k
            from public.raises where status in ('active', 'completed', 'unsuccessful') and category_slug is not null
           group by category_slug) c;

  select coalesce(jsonb_agg(jsonb_build_object('country', c.country, 'members', c.n) order by c.n desc), '[]'::jsonb)
    into by_country
    from (select coalesce(nullif(country, ''), 'Not set') as country, count(*) as n
            from public.profiles group by 1) c;

  return jsonb_build_object('totals', totals, 'daily', daily, 'by_category', by_category, 'by_country', by_country);
end;
$$;
revoke all on function public.admin_metrics(int) from public, anon;
grant execute on function public.admin_metrics(int) to authenticated;
