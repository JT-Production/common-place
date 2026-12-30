-- 0007 — Identity verification, contact form, suspended creators, organisations & opportunities
--
-- Run after 0001–0006 in the Supabase SQL editor. Safe to re-run (re-running an EARLIER file afterwards would undo
-- the few functions/policies this file replaces, so always run in order).
--
--  1. Identity verification: members upload a government ID to a private bucket and submit a request; admins view
--     the document and approve or decline (admin_set_verification now also closes the request).
--  2. Contact form: visitors (signed in or not) send a message that lands in the admin support screen.
--     Rate-limited per sender, per email and overall.
--  3. Suspended creators: their Raises disappear from public view until they're reinstated.
--  4. Organisations: separate organisation logins (account_type = 'institution'), a public organisation page and a
--     light verification (website + official email + description, checked by an admin).
--  5. Opportunities: verified organisations publish grants / sponsorships / programmes straight away; admins can
--     unpublish. Suspended organisations' opportunities are hidden.
--  6. Applications: members apply with private document uploads; organisations move them through
--     submitted → under review → shortlisted → accepted / declined → completed; both sides are notified.

-- ───────────── Shared helpers ─────────────
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('follow', 'like', 'comment', 'repost', 'system', 'raise', 'support', 'account', 'opportunity'));

-- True unless the account is suspended (restricted accounts stay visible; they just can't post).
create or replace function public.account_active(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce((select status <> 'suspended' from public.profiles where id = uid), false) $$;
grant execute on function public.account_active(uuid) to anon, authenticated;

create or replace function public.is_individual()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce((select account_type = 'individual' from public.profiles where id = auth.uid()), false) $$;
grant execute on function public.is_individual() to authenticated;

-- ═════════════ 1. Identity verification ═════════════
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('identity-docs', 'identity-docs', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.verification_requests (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  legal_name      text not null check (char_length(legal_name) between 2 and 120),
  doc_type        text not null check (doc_type in ('passport', 'national_id', 'drivers_licence', 'voters_card', 'residence_permit')),
  doc_country     text not null check (char_length(doc_country) between 2 and 60),
  document_path   text not null check (char_length(document_path) <= 300),
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_reason text check (char_length(decision_reason) <= 500),
  reviewed_by     uuid references auth.users (id) on delete set null,
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now()
);
create unique index if not exists verification_requests_one_pending on public.verification_requests (user_id) where status = 'pending';
create index if not exists verification_requests_status_idx on public.verification_requests (status, created_at desc);

alter table public.verification_requests enable row level security;
drop policy if exists "Members and admins read verification requests" on public.verification_requests;
create policy "Members and admins read verification requests" on public.verification_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
revoke all on public.verification_requests from anon, authenticated;
grant select on public.verification_requests to authenticated;

create or replace function public.identity_doc_in_use(path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.verification_requests where document_path = path) $$;
grant execute on function public.identity_doc_in_use(text) to authenticated;

drop policy if exists "Identity docs owners upload" on storage.objects;
create policy "Identity docs owners upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'identity-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Identity docs owners and admins read" on storage.objects;
create policy "Identity docs owners and admins read" on storage.objects for select to authenticated
  using (bucket_id = 'identity-docs'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
-- Owners may clear an upload they never submitted; submitted documents stay until an admin removes them.
drop policy if exists "Identity docs delete" on storage.objects;
create policy "Identity docs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'identity-docs'
         and (public.is_admin()
              or ((storage.foldername(name))[1] = (select auth.uid())::text and not public.identity_doc_in_use(name))));

create or replace function public.submit_verification_request(legal text, dtype text, country text, doc text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  p public.profiles;
  rid uuid;
begin
  if uid is null then raise exception 'Sign in to verify your identity' using errcode = '42501'; end if;
  select * into p from public.profiles where id = uid;
  if p.account_type <> 'individual' then
    raise exception 'Organisations are verified from the workspace' using errcode = '42501';
  end if;
  if p.status = 'suspended' then raise exception 'Your account is suspended' using errcode = '42501'; end if;
  if p.verification = 'verified' then raise exception 'You''re already verified' using errcode = '22023'; end if;
  if exists (select 1 from public.verification_requests where user_id = uid and status = 'pending') then
    raise exception 'Your ID is already being reviewed' using errcode = '22023';
  end if;
  if (select count(*) from public.verification_requests
      where user_id = uid and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Too many attempts today. Try again tomorrow.' using errcode = '42501';
  end if;
  if doc is null or split_part(doc, '/', 1) <> uid::text
     or not exists (select 1 from storage.objects where bucket_id = 'identity-docs' and name = doc) then
    raise exception 'Upload a photo or scan of your ID first' using errcode = '22023';
  end if;
  insert into public.verification_requests (user_id, legal_name, doc_type, doc_country, document_path)
  values (uid, trim(legal), dtype, trim(country), doc) returning id into rid;
  update public.profiles set verification = 'pending' where id = uid;
  return rid;
end;
$$;
revoke all on function public.submit_verification_request(text, text, text, text) from public, anon;
grant execute on function public.submit_verification_request(text, text, text, text) to authenticated;

-- Replaces the 0006 version: same behaviour, and it also closes the member's pending request.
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
  update public.verification_requests
     set status = case when verified then 'approved' else 'rejected' end,
         decision_reason = nullif(trim(coalesce(reason, '')), ''), reviewed_by = auth.uid(), reviewed_at = now()
   where user_id = uid and status = 'pending';
  perform public.audit(case when verified then 'user.verified' else 'user.verification_declined' end,
                       'user', uid::text, nullif(trim(coalesce(reason, '')), ''));
  perform public.admin_notify(uid, 'account', 'system',
    case when verified then 'Your identity is verified' else 'Your verification was declined' end,
    case when verified then 'A verified badge now shows on your profile.'
         else 'Reason: ' || trim(reason) || '. You can submit again.' end,
    '/settings?tab=verification');
end;
$$;
revoke all on function public.admin_set_verification(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_verification(uuid, boolean, text) to authenticated;

-- ═════════════ 2. Contact form ═════════════
create table if not exists public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  ref         bigint generated always as identity (start with 5001),   -- shown as C-5001
  user_id     uuid references public.profiles (id) on delete set null,
  name        text not null check (char_length(name) between 2 and 80),
  email       text not null check (char_length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  topic       text not null check (topic in ('general', 'press', 'partnerships', 'concern')),
  body        text not null check (char_length(body) between 20 and 4000),
  sender_key  text,   -- md5 of the sender's IP; used only for rate limiting
  status      text not null default 'new' check (status in ('new', 'resolved')),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists contact_messages_status_idx on public.contact_messages (status, created_at desc);
create index if not exists contact_messages_sender_idx on public.contact_messages (sender_key, created_at desc);

alter table public.contact_messages enable row level security;
drop policy if exists "Admins read contact messages" on public.contact_messages;
create policy "Admins read contact messages" on public.contact_messages for select to authenticated
  using (public.is_admin());
revoke all on public.contact_messages from anon, authenticated;
grant select on public.contact_messages to authenticated;

create or replace function public.submit_contact_message(nm text, em text, tpc text, msg text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  hdr json := nullif(current_setting('request.headers', true), '')::json;
  ip text := coalesce(hdr ->> 'cf-connecting-ip', hdr ->> 'x-real-ip',
                      nullif(trim(split_part(coalesce(hdr ->> 'x-forwarded-for', ''), ',', 1)), ''));
  k text := case when ip is null then null else md5(ip) end;
  e text := lower(trim(coalesce(em, '')));
  r bigint;
begin
  if char_length(trim(coalesce(msg, ''))) < 20 then
    raise exception 'Tell us a little more (20+ characters)' using errcode = '22023';
  end if;
  if k is not null and (select count(*) from public.contact_messages
                         where sender_key = k and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You''ve sent several messages. Please try again later.' using errcode = '42501';
  end if;
  if (select count(*) from public.contact_messages
      where lower(email) = e and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You''ve sent several messages. Please try again later.' using errcode = '42501';
  end if;
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'We''re receiving a lot of messages right now. Please try again shortly.' using errcode = '42501';
  end if;
  insert into public.contact_messages (user_id, name, email, topic, body, sender_key)
  values (auth.uid(), trim(nm), e, tpc, trim(msg), k) returning ref into r;
  return r;
end;
$$;
revoke all on function public.submit_contact_message(text, text, text, text) from public;
grant execute on function public.submit_contact_message(text, text, text, text) to anon, authenticated;

create or replace function public.admin_set_contact_status(mid uuid, st text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if st not in ('new', 'resolved') then raise exception 'Unknown status' using errcode = '22023'; end if;
  update public.contact_messages
     set status = st,
         resolved_by = case when st = 'resolved' then auth.uid() end,
         resolved_at = case when st = 'resolved' then now() end
   where id = mid;
  if not found then raise exception 'Message not found' using errcode = '22023'; end if;
  perform public.audit('contact.' || case when st = 'resolved' then 'resolved' else 'reopened' end, 'contact', mid::text, null);
end;
$$;
revoke all on function public.admin_set_contact_status(uuid, text) from public, anon;
grant execute on function public.admin_set_contact_status(uuid, text) to authenticated;

-- ═════════════ 3. Suspended creators' Raises are hidden ═════════════
drop policy if exists "Public Raises are readable" on public.raises;
create policy "Public Raises are readable" on public.raises for select to anon, authenticated
  using ((public.raise_is_public(status) and public.account_active(creator_id))
         or creator_id = (select auth.uid()) or public.is_admin());

create or replace function public.raise_visible(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.raises r
                 where r.id = rid
                   and ((public.raise_is_public(r.status) and public.account_active(r.creator_id))
                        or r.creator_id = auth.uid() or public.is_admin()));
$$;
grant execute on function public.raise_visible(uuid) to anon, authenticated;

-- Raises are for individual creators; organisation accounts post opportunities instead.
drop policy if exists "Creators start drafts" on public.raises;
create policy "Creators start drafts" on public.raises for insert to authenticated
  with check (creator_id = (select auth.uid()) and status = 'draft' and public.can_post() and public.is_individual());

-- ═════════════ 4. Organisations ═════════════
create table if not exists public.organisations (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null unique references public.profiles (id) on delete cascade,  -- the organisation login
  slug          text unique,
  name          text not null check (char_length(name) between 2 and 120),
  kind          text not null default 'other'
                check (kind in ('company', 'ngo', 'foundation', 'university', 'government', 'research', 'other')),
  tagline       text check (char_length(tagline) <= 140),
  description   text check (char_length(description) <= 2000),
  mission       text check (char_length(mission) <= 1000),
  industry      text check (char_length(industry) <= 60),
  location      text check (char_length(location) <= 80),
  website       text check (char_length(website) <= 200 and website ~* '^https?://[^[:space:]]+\.[^[:space:]]+$'),
  contact_email text check (char_length(contact_email) <= 254
                            and contact_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  logo_url      text check (char_length(logo_url) <= 500),
  cover_url     text check (char_length(cover_url) <= 500),
  verification  text not null default 'unverified' check (verification in ('unverified', 'pending', 'verified')),
  submitted_at  timestamptz,
  verified_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists organisations_verification_idx on public.organisations (verification, submitted_at);

create or replace function public.organisations_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  base text;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or new.slug is null then
    base := trim(both '-' from left(lower(regexp_replace(coalesce(nullif(trim(new.name), ''), 'org'), '[^a-zA-Z0-9]+', '-', 'g')), 50));
    base := coalesce(nullif(base, ''), 'org');
    if exists (select 1 from public.organisations o where o.slug = base and o.id <> new.id) then
      base := base || '-' || substr(replace(new.id::text, '-', ''), 1, 5);
    end if;
    new.slug := base;
  end if;
  -- Changing the name, website or official email of a verified organisation sends it back for a check.
  if tg_op = 'UPDATE' and old.verification = 'verified' and current_user in ('authenticated', 'anon')
     and not public.is_admin()
     and (new.name is distinct from old.name or new.website is distinct from old.website
          or new.contact_email is distinct from old.contact_email) then
    new.verification := 'pending';
    new.submitted_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists organisations_before_write on public.organisations;
create trigger organisations_before_write before insert or update on public.organisations
  for each row execute function public.organisations_before_write();

create or replace function public.owns_org(oid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.organisations where id = oid and owner_id = auth.uid()) $$;
grant execute on function public.owns_org(uuid) to anon, authenticated;

create or replace function public.org_active(oid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.status <> 'suspended' from public.organisations o
                   join public.profiles p on p.id = o.owner_id where o.id = oid), false)
$$;
grant execute on function public.org_active(uuid) to anon, authenticated;

alter table public.organisations enable row level security;
drop policy if exists "Organisations are public" on public.organisations;
create policy "Organisations are public" on public.organisations for select to anon, authenticated
  using (public.account_active(owner_id) or owner_id = (select auth.uid()) or public.is_admin());
drop policy if exists "Organisation logins create their organisation" on public.organisations;
create policy "Organisation logins create their organisation" on public.organisations for insert to authenticated
  with check (owner_id = (select auth.uid()) and not public.is_individual()
              and exists (select 1 from public.profiles where id = (select auth.uid()) and account_type = 'institution'));
drop policy if exists "Owners edit their organisation" on public.organisations;
create policy "Owners edit their organisation" on public.organisations for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

revoke all on public.organisations from anon, authenticated;
grant select on public.organisations to anon, authenticated;
grant insert (owner_id, name, kind, tagline, description, mission, industry, location, website, contact_email,
              logo_url, cover_url) on public.organisations to authenticated;
grant update (name, kind, tagline, description, mission, industry, location, website, contact_email,
              logo_url, cover_url) on public.organisations to authenticated;

-- Sign-up: organisation logins pass account_type = 'institution' and org_name in the sign-up metadata.
-- Anyone can create one; it can't publish until an admin verifies it. Google sign-ups are always individuals.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_org boolean := coalesce(new.raw_user_meta_data ->> 'account_type', '') = 'institution';
  org_name text := left(nullif(trim(new.raw_user_meta_data ->> 'org_name'), ''), 120);
  kind text := coalesce(new.raw_user_meta_data ->> 'org_kind', 'other');
  display text;
begin
  display := coalesce(
    case when is_org then org_name end,
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(new.email, '@', 1)
  );
  insert into public.profiles (id, name, avatar_url, account_type, onboarded)
  values (
    new.id,
    display,
    nullif(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), ''),
    case when is_org then 'institution' else 'individual' end,
    is_org   -- organisations skip the creator onboarding
  )
  on conflict (id) do nothing;
  if is_org then
    if kind not in ('company', 'ngo', 'foundation', 'university', 'government', 'research', 'other') then
      kind := 'other';
    end if;
    insert into public.organisations (owner_id, name, kind, contact_email)
    values (new.id, case when char_length(display) >= 2 then display else 'New organisation' end, kind,
            case when new.email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then left(new.email, 254) end)
    on conflict (owner_id) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.submit_org_verification()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.organisations;
begin
  select * into o from public.organisations where owner_id = auth.uid();
  if not found then raise exception 'Organisation accounts only' using errcode = '42501'; end if;
  if not public.account_active(auth.uid()) then raise exception 'Your account is suspended' using errcode = '42501'; end if;
  if o.verification = 'verified' then raise exception 'Already verified' using errcode = '22023'; end if;
  if o.verification = 'pending' then raise exception 'Already being reviewed' using errcode = '22023'; end if;
  if o.website is null or o.contact_email is null or char_length(coalesce(o.description, '')) < 30 then
    raise exception 'Add your website, an official email and a short description (30+ characters) first'
      using errcode = '22023';
  end if;
  update public.organisations set verification = 'pending', submitted_at = now() where id = o.id;
end;
$$;
revoke all on function public.submit_org_verification() from public, anon;
grant execute on function public.submit_org_verification() to authenticated;

create or replace function public.admin_set_org_verification(oid uuid, verified boolean, reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.organisations;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if not verified and char_length(trim(coalesce(reason, ''))) < 5 then
    raise exception 'Give a reason (5+ characters)' using errcode = '22023';
  end if;
  update public.organisations
     set verification = case when verified then 'verified' else 'unverified' end,
         verified_at = case when verified then now() end
   where id = oid returning * into o;
  if not found then raise exception 'Organisation not found' using errcode = '22023'; end if;
  perform public.audit(case when verified then 'org.verified' else 'org.verification_declined' end,
                       'organisation', oid::text, nullif(trim(coalesce(reason, '')), ''), jsonb_build_object('name', o.name));
  perform public.admin_notify(o.owner_id, 'account', 'system',
    case when verified then o.name || ' is verified' else 'Verification needs another look' end,
    case when verified then 'You can now publish opportunities.'
         else 'Reason: ' || trim(reason) || '. Update your profile and submit again.' end,
    '/workspace/profile');
end;
$$;
revoke all on function public.admin_set_org_verification(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_org_verification(uuid, boolean, text) to authenticated;

create or replace function public.admin_list_organisations()
returns table (
  id uuid, slug text, name text, kind text, website text, contact_email text, description text, location text,
  logo_url text, verification text, submitted_at timestamptz, created_at timestamptz, owner_id uuid,
  login_email text, owner_status text, opportunities bigint, live_opportunities bigint, applications bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select o.id, o.slug, o.name, o.kind, o.website, o.contact_email, o.description, o.location, o.logo_url,
           o.verification, o.submitted_at, o.created_at, o.owner_id, u.email::text, p.status,
           (select count(*) from public.org_opportunities x where x.org_id = o.id),
           (select count(*) from public.org_opportunities x where x.org_id = o.id and x.status = 'open'),
           (select count(*) from public.opportunity_applications a
              join public.org_opportunities x on x.id = a.opportunity_id where x.org_id = o.id)
      from public.organisations o
      join public.profiles p on p.id = o.owner_id
      join auth.users u on u.id = o.owner_id
     order by (o.verification = 'pending') desc, o.submitted_at nulls last, o.created_at desc;
end;
$$;

-- ═════════════ 5. Opportunities ═════════════
create table if not exists public.org_opportunities (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.organisations (id) on delete cascade,
  slug               text unique,
  type               text not null check (type in ('grant', 'sponsorship', 'scholarship', 'internship', 'mentorship',
                       'job', 'brand_campaign', 'training', 'research', 'partnership', 'funding_initiative',
                       'freelance', 'competition', 'ambassador', 'affiliate')),
  title              text not null check (char_length(title) between 5 and 120),
  summary            text not null check (char_length(summary) between 10 and 280),
  description        text not null default '' check (char_length(description) <= 8000),
  category_slug      text check (char_length(category_slug) <= 40),
  location           text not null default '' check (char_length(location) <= 80),
  remote             boolean not null default false,
  amount_min         numeric(14, 2) check (amount_min >= 0),
  amount_max         numeric(14, 2) check (amount_max > 0),
  currency           text not null default 'USD' check (currency in ('USD', 'EUR', 'GBP', 'NGN', 'KES', 'GHS', 'CAD')),
  compensation       text check (char_length(compensation) <= 120),
  eligibility        text[] not null default '{}' check (cardinality(eligibility) <= 20),
  required_documents text[] not null default '{}' check (cardinality(required_documents) <= 10),
  selection_criteria text[] not null default '{}' check (cardinality(selection_criteria) <= 20),
  instructions       text not null default '' check (char_length(instructions) <= 2000),
  opens_at           date not null default current_date,
  closes_at          date not null,
  apply_on_platform  boolean not null default true,
  external_url       text check (char_length(external_url) <= 500 and external_url ~* '^https?://'),
  image_url          text check (char_length(image_url) <= 500),
  status             text not null default 'draft' check (status in ('draft', 'open', 'closed', 'unpublished')),
  unpublished_reason text check (char_length(unpublished_reason) <= 500),
  applicant_count    integer not null default 0,
  published_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (closes_at >= opens_at),
  check (amount_min is null or amount_max is null or amount_min <= amount_max),
  check (apply_on_platform or external_url is not null)
);
create index if not exists org_opportunities_org_idx on public.org_opportunities (org_id, created_at desc);
create index if not exists org_opportunities_status_idx on public.org_opportunities (status, closes_at);

create or replace function public.org_opportunities_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  base text;
  member boolean := current_user in ('authenticated', 'anon') and not public.is_admin();
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    base := trim(both '-' from left(lower(regexp_replace(coalesce(nullif(trim(new.title), ''), 'opportunity'), '[^a-zA-Z0-9]+', '-', 'g')), 60));
    new.slug := coalesce(nullif(base, ''), 'opportunity') || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  if member then
    if tg_op = 'UPDATE' and old.status = 'unpublished' and new.status <> 'unpublished' then
      raise exception 'Commonplace unpublished this opportunity. Contact support to restore it.' using errcode = '42501';
    end if;
    if new.status = 'unpublished' and (tg_op = 'INSERT' or old.status <> 'unpublished') then
      raise exception 'Only Commonplace admins can unpublish' using errcode = '42501';
    end if;
    if new.status = 'closed' and tg_op = 'INSERT' then
      raise exception 'New opportunities start as a draft or open' using errcode = '22023';
    end if;
    if new.status = 'open' and (tg_op = 'INSERT' or old.status <> 'open') then
      if not exists (select 1 from public.organisations o join public.profiles p on p.id = o.owner_id
                      where o.id = new.org_id and o.verification = 'verified' and p.status = 'active') then
        raise exception 'Your organisation must be verified before publishing' using errcode = '42501';
      end if;
      if new.closes_at < current_date then
        raise exception 'Set a closing date in the future to publish' using errcode = '22023';
      end if;
    end if;
  end if;
  if new.status = 'open' and new.published_at is null then new.published_at := now(); end if;
  return new;
end;
$$;
drop trigger if exists org_opportunities_before_write on public.org_opportunities;
create trigger org_opportunities_before_write before insert or update on public.org_opportunities
  for each row execute function public.org_opportunities_before_write();

-- Followers hear about an organisation's new opportunity the first time it's published.
create or replace function public.org_opportunities_announce()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.organisations;
begin
  if new.published_at is not null and (tg_op = 'INSERT' or old.published_at is null) then
    select * into o from public.organisations where id = new.org_id;
    insert into public.notifications (user_id, actor_id, kind, type, title, body, href)
    select f.user_id, o.owner_id, 'opportunity', 'opportunity', o.name || ' posted a new opportunity', new.title,
           '/opportunities/' || new.slug
      from public.org_follows f
     where f.org_id = new.org_id::text and f.user_id <> o.owner_id
     limit 5000;
  end if;
  return null;
end;
$$;
revoke all on function public.org_opportunities_announce() from public, anon, authenticated;
drop trigger if exists org_opportunities_announce on public.org_opportunities;
create trigger org_opportunities_announce after insert or update of status on public.org_opportunities
  for each row execute function public.org_opportunities_announce();

alter table public.org_opportunities enable row level security;
drop policy if exists "Published opportunities are public" on public.org_opportunities;
create policy "Published opportunities are public" on public.org_opportunities for select to anon, authenticated
  using ((status in ('open', 'closed') and public.org_active(org_id)) or public.owns_org(org_id) or public.is_admin());
drop policy if exists "Organisations create opportunities" on public.org_opportunities;
create policy "Organisations create opportunities" on public.org_opportunities for insert to authenticated
  with check (public.owns_org(org_id) and public.can_post());
drop policy if exists "Organisations edit opportunities" on public.org_opportunities;
create policy "Organisations edit opportunities" on public.org_opportunities for update to authenticated
  using (public.owns_org(org_id)) with check (public.owns_org(org_id));
drop policy if exists "Organisations delete unused drafts" on public.org_opportunities;
create policy "Organisations delete unused drafts" on public.org_opportunities for delete to authenticated
  using (public.owns_org(org_id) and status = 'draft' and applicant_count = 0);

revoke all on public.org_opportunities from anon, authenticated;
grant select on public.org_opportunities to anon, authenticated;
grant insert (org_id, type, title, summary, description, category_slug, location, remote, amount_min, amount_max,
              currency, compensation, eligibility, required_documents, selection_criteria, instructions, opens_at,
              closes_at, apply_on_platform, external_url, image_url, status) on public.org_opportunities to authenticated;
grant update (type, title, summary, description, category_slug, location, remote, amount_min, amount_max,
              currency, compensation, eligibility, required_documents, selection_criteria, instructions, opens_at,
              closes_at, apply_on_platform, external_url, image_url, status) on public.org_opportunities to authenticated;
grant delete on public.org_opportunities to authenticated;

create or replace function public.admin_set_opportunity_published(oid uuid, publish boolean, reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.org_opportunities;
  owner uuid;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if not publish and char_length(trim(coalesce(reason, ''))) < 5 then
    raise exception 'Give a reason (5+ characters)' using errcode = '22023';
  end if;
  update public.org_opportunities
     set status = case when publish then (case when closes_at < current_date then 'closed' else 'open' end)
                       else 'unpublished' end,
         unpublished_reason = case when publish then null else trim(reason) end
   where id = oid returning * into x;
  if not found then raise exception 'Opportunity not found' using errcode = '22023'; end if;
  select owner_id into owner from public.organisations where id = x.org_id;
  perform public.audit(case when publish then 'opportunity.restored' else 'opportunity.unpublished' end,
                       'opportunity', oid::text, nullif(trim(coalesce(reason, '')), ''), jsonb_build_object('title', x.title));
  perform public.admin_notify(owner, 'opportunity', 'opportunity',
    case when publish then '“' || x.title || '” is live again' else '“' || x.title || '” was unpublished' end,
    case when publish then 'An admin restored it.' else 'Reason: ' || trim(reason) || '. Contact support if you think this is a mistake.' end,
    '/workspace/opportunities');
end;
$$;
revoke all on function public.admin_set_opportunity_published(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_opportunity_published(uuid, boolean, text) to authenticated;

-- ═════════════ 6. Applications ═════════════
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-docs', 'application-docs', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.opportunity_applications (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.org_opportunities (id) on delete cascade,
  applicant_id   uuid not null references public.profiles (id) on delete cascade,
  pitch          text not null check (char_length(pitch) between 20 and 3000),
  answers        jsonb not null default '[]'::jsonb check (jsonb_typeof(answers) = 'array' and length(answers::text) <= 12000),
  portfolio_url  text check (char_length(portfolio_url) <= 500 and portfolio_url ~* '^https?://'),
  status         text not null default 'submitted' check (status in ('submitted', 'under_review', 'shortlisted',
                   'accepted', 'rejected', 'completed', 'withdrawn')),
  decision_note  text check (char_length(decision_note) <= 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (opportunity_id, applicant_id)
);
create index if not exists opportunity_applications_applicant_idx on public.opportunity_applications (applicant_id, created_at desc);
create index if not exists opportunity_applications_opp_idx on public.opportunity_applications (opportunity_id, created_at desc);

create table if not exists public.application_documents (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.opportunity_applications (id) on delete cascade,
  label          text not null check (char_length(label) between 1 and 120),
  file_name      text not null check (char_length(file_name) between 1 and 200),
  path           text not null unique check (char_length(path) <= 300),
  size_bytes     integer,
  mime           text check (char_length(mime) <= 120),
  created_at     timestamptz not null default now()
);
create index if not exists application_documents_app_idx on public.application_documents (application_id);

create table if not exists public.application_events (
  id             bigint generated always as identity primary key,
  application_id uuid not null references public.opportunity_applications (id) on delete cascade,
  status         text not null,
  note           text check (char_length(note) <= 1000),
  actor_id       uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists application_events_app_idx on public.application_events (application_id, created_at);

-- Internal review notes: the organisation's eyes only.
create table if not exists public.application_notes (
  application_id uuid primary key references public.opportunity_applications (id) on delete cascade,
  body           text not null default '' check (char_length(body) <= 4000),
  updated_by     uuid references auth.users (id) on delete set null,
  updated_at     timestamptz not null default now()
);

create or replace function public.reviews_application(aid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.opportunity_applications a
                   join public.org_opportunities x on x.id = a.opportunity_id
                   join public.organisations o on o.id = x.org_id
                  where a.id = aid and o.owner_id = auth.uid())
$$;
grant execute on function public.reviews_application(uuid) to authenticated;

create or replace function public.sees_application(aid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or public.reviews_application(aid)
      or exists (select 1 from public.opportunity_applications a where a.id = aid and a.applicant_id = auth.uid())
$$;
grant execute on function public.sees_application(uuid) to authenticated;

alter table public.opportunity_applications enable row level security;
alter table public.application_documents   enable row level security;
alter table public.application_events      enable row level security;
alter table public.application_notes       enable row level security;

drop policy if exists "Applicants, reviewers and admins read applications" on public.opportunity_applications;
create policy "Applicants, reviewers and admins read applications" on public.opportunity_applications
  for select to authenticated
  using (applicant_id = (select auth.uid()) or public.owns_org((select x.org_id from public.org_opportunities x
                                                                 where x.id = opportunity_id))
         or public.is_admin());
drop policy if exists "Application documents follow the application" on public.application_documents;
create policy "Application documents follow the application" on public.application_documents for select to authenticated
  using (public.sees_application(application_id));
drop policy if exists "Application events follow the application" on public.application_events;
create policy "Application events follow the application" on public.application_events for select to authenticated
  using (public.sees_application(application_id));
drop policy if exists "Reviewers read their notes" on public.application_notes;
create policy "Reviewers read their notes" on public.application_notes for select to authenticated
  using (public.reviews_application(application_id));

-- Everything is written through the functions below.
revoke all on public.opportunity_applications, public.application_documents, public.application_events,
              public.application_notes from anon, authenticated;
grant select on public.opportunity_applications, public.application_documents, public.application_events,
                public.application_notes to authenticated;

create or replace function public.can_read_application_doc(path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.application_documents d
                  where d.path = can_read_application_doc.path
                    and (public.is_admin() or public.reviews_application(d.application_id)))
$$;
grant execute on function public.can_read_application_doc(text) to authenticated;

create or replace function public.application_doc_in_use(path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.application_documents d where d.path = application_doc_in_use.path) $$;
grant execute on function public.application_doc_in_use(text) to authenticated;

drop policy if exists "Application docs owners upload" on storage.objects;
create policy "Application docs owners upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'application-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Application docs read" on storage.objects;
create policy "Application docs read" on storage.objects for select to authenticated
  using (bucket_id = 'application-docs'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_read_application_doc(name)));
drop policy if exists "Application docs owners delete unused" on storage.objects;
create policy "Application docs owners delete unused" on storage.objects for delete to authenticated
  using (bucket_id = 'application-docs' and (storage.foldername(name))[1] = (select auth.uid())::text
         and not public.application_doc_in_use(name));

create or replace function public.apply_to_opportunity(
  opp uuid, pitch text, answers jsonb default '[]'::jsonb, portfolio text default null, docs jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  x public.org_opportunities;
  owner uuid;
  aid uuid;
  d record;
  missing text;
begin
  if uid is null then raise exception 'Sign in to apply' using errcode = '42501'; end if;
  if not public.is_individual() then raise exception 'Organisation accounts can''t apply' using errcode = '42501'; end if;
  if not public.can_post() then raise exception 'Your account can''t apply right now' using errcode = '42501'; end if;
  select * into x from public.org_opportunities where id = opp for update;
  if not found or x.status <> 'open' or not public.org_active(x.org_id) then
    raise exception 'This opportunity isn''t open for applications' using errcode = '22023';
  end if;
  if not x.apply_on_platform then raise exception 'Apply on the organisation''s site' using errcode = '22023'; end if;
  if x.opens_at > current_date then raise exception 'Applications haven''t opened yet' using errcode = '22023'; end if;
  if x.closes_at < current_date then raise exception 'Applications have closed' using errcode = '22023'; end if;
  if exists (select 1 from public.opportunity_applications a where a.opportunity_id = opp and a.applicant_id = uid) then
    raise exception 'You''ve already applied to this opportunity' using errcode = '22023';
  end if;
  if (select count(*) from public.opportunity_applications a
      where a.applicant_id = uid and a.created_at > now() - interval '1 day') >= 20 then
    raise exception 'You''ve sent a lot of applications today. Try again tomorrow.' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(pitch, ''))) < 20 then
    raise exception 'Tell them why you''re a good fit (20+ characters)' using errcode = '22023';
  end if;
  docs := coalesce(docs, '[]'::jsonb);
  if jsonb_typeof(docs) <> 'array' or jsonb_array_length(docs) > 10 then
    raise exception 'Attach up to 10 documents' using errcode = '22023';
  end if;
  for d in select * from jsonb_to_recordset(docs) as r(label text, path text, name text, size integer, mime text) loop
    if d.path is null or split_part(d.path, '/', 1) <> uid::text
       or not exists (select 1 from storage.objects s where s.bucket_id = 'application-docs' and s.name = d.path) then
      raise exception 'A document didn''t upload. Please attach it again.' using errcode = '22023';
    end if;
  end loop;
  select string_agg(req, ', ') into missing
    from unnest(x.required_documents) as req
   where not exists (select 1 from jsonb_to_recordset(docs) as r(label text)
                      where lower(trim(r.label)) = lower(trim(req)));
  if missing is not null then raise exception 'Attach: %', missing using errcode = '22023'; end if;

  insert into public.opportunity_applications (opportunity_id, applicant_id, pitch, answers, portfolio_url)
  values (opp, uid, trim(pitch), coalesce(answers, '[]'::jsonb), nullif(trim(coalesce(portfolio, '')), ''))
  returning id into aid;
  insert into public.application_documents (application_id, label, file_name, path, size_bytes, mime)
  select aid, left(trim(r.label), 120), left(coalesce(nullif(trim(r.name), ''), 'document'), 200), r.path, r.size, left(r.mime, 120)
    from jsonb_to_recordset(docs) as r(label text, path text, name text, size integer, mime text);
  insert into public.application_events (application_id, status, actor_id) values (aid, 'submitted', uid);
  update public.org_opportunities set applicant_count = applicant_count + 1 where id = opp;
  select owner_id into owner from public.organisations where id = x.org_id;
  perform public.admin_notify(owner, 'opportunity', 'application', 'New application: ' || x.title,
                              public.actor_name() || ' applied.', '/workspace/applications/' || aid);
  return aid;
end;
$$;
revoke all on function public.apply_to_opportunity(uuid, text, jsonb, text, jsonb) from public, anon;
grant execute on function public.apply_to_opportunity(uuid, text, jsonb, text, jsonb) to authenticated;

create or replace function public.withdraw_application(aid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.opportunity_applications;
  x public.org_opportunities;
  owner uuid;
begin
  select * into a from public.opportunity_applications where id = aid and applicant_id = auth.uid() for update;
  if not found then raise exception 'Application not found' using errcode = '22023'; end if;
  if a.status not in ('submitted', 'under_review', 'shortlisted') then
    raise exception 'This application can''t be withdrawn now' using errcode = '22023';
  end if;
  update public.opportunity_applications set status = 'withdrawn', updated_at = now() where id = aid;
  insert into public.application_events (application_id, status, actor_id) values (aid, 'withdrawn', auth.uid());
  update public.org_opportunities set applicant_count = greatest(0, applicant_count - 1)
   where id = a.opportunity_id returning * into x;
  select owner_id into owner from public.organisations where id = x.org_id;
  perform public.admin_notify(owner, 'opportunity', 'application', 'Application withdrawn: ' || x.title,
                              public.actor_name() || ' withdrew their application.', '/workspace/applications/' || aid);
end;
$$;
revoke all on function public.withdraw_application(uuid) from public, anon;
grant execute on function public.withdraw_application(uuid) to authenticated;

create or replace function public.decide_application(aid uuid, st text, note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.opportunity_applications;
  x public.org_opportunities;
  n text := nullif(trim(coalesce(note, '')), '');
begin
  if not public.reviews_application(aid) then raise exception 'Not your application to review' using errcode = '42501'; end if;
  select * into a from public.opportunity_applications where id = aid for update;
  select * into x from public.org_opportunities where id = a.opportunity_id;
  if not (
    (a.status in ('submitted', 'under_review', 'shortlisted') and st in ('under_review', 'shortlisted', 'accepted', 'rejected')
       and st <> a.status and not (a.status = 'shortlisted' and st = 'under_review'))
    or (a.status = 'accepted' and st = 'completed')
  ) then
    raise exception 'Can''t move a % application to %', replace(a.status, '_', ' '), replace(st, '_', ' ') using errcode = '22023';
  end if;
  if st = 'rejected' and char_length(coalesce(n, '')) < 5 then
    raise exception 'Add a short note for the applicant (5+ characters)' using errcode = '22023';
  end if;
  if char_length(coalesce(n, '')) > 1000 then raise exception 'Keep the note under 1000 characters' using errcode = '22023'; end if;
  update public.opportunity_applications
     set status = st, updated_at = now(),
         decision_note = case when st in ('accepted', 'rejected') then n else decision_note end
   where id = aid;
  insert into public.application_events (application_id, status, note, actor_id) values (aid, st, n, auth.uid());
  perform public.admin_notify(a.applicant_id, 'opportunity', 'application',
    case st when 'under_review' then 'Your application is being reviewed'
            when 'shortlisted'  then 'You''ve been shortlisted'
            when 'accepted'     then 'Your application was accepted'
            when 'rejected'     then 'An update on your application'
            else 'Marked complete' end,
    x.title || coalesce(' — ' || n, ''), '/applications/' || aid);
end;
$$;
revoke all on function public.decide_application(uuid, text, text) from public, anon;
grant execute on function public.decide_application(uuid, text, text) to authenticated;

create or replace function public.save_application_note(aid uuid, body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.reviews_application(aid) then raise exception 'Not your application to review' using errcode = '42501'; end if;
  insert into public.application_notes (application_id, body, updated_by, updated_at)
  values (aid, left(coalesce(body, ''), 4000), auth.uid(), now())
  on conflict (application_id) do update set body = excluded.body, updated_by = excluded.updated_by, updated_at = now();
end;
$$;
revoke all on function public.save_application_note(uuid, text) from public, anon;
grant execute on function public.save_application_note(uuid, text) to authenticated;

-- Defined last because it counts opportunities and applications.
revoke all on function public.admin_list_organisations() from public, anon;
grant execute on function public.admin_list_organisations() to authenticated;
