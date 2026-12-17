# Backend integration

The UI is built so that a Supabase (Postgres, Auth, Storage) backend can replace the mocks **without changing components**. This document lists what's simulated today and what has to change.

## What is simulated (not secure)

| Area                          | Today                                                                                                                                          | Production requirement                                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Auth                          | **Individuals: Supabase Auth** (email + password, Google, email confirmation, Turnstile CAPTCHA). Institutions: demo personas (demo mode only) | Move institution sign-up to Supabase                                                                                         |
| Roles / admin                 | `profiles.role` loaded into the session; `/admin` checked on the server (`admin-guard.ts`) when demo mode is off; `is_admin()` SQL helper      | Use `is_admin()` in RLS policies for admin tables and server actions                                                         |
| Payments                      | Card fields validated then discarded; outcome chosen by a checkbox                                                                             | PSP (e.g. Stripe or Paystack/Flutterwave for NG) hosted fields, server-created intents, **webhooks are the source of truth** |
| Verification                  | Status toggles in settings and admin                                                                                                           | KYC provider; never store raw ID documents in the app DB                                                                     |
| Moderation                    | `useAdmin` in memory plus audit entries                                                                                                        | Server actions writing to `audit_logs` in the same transaction                                                               |
| Drafts, uploads               | Profile photos: Supabase Storage `avatars` bucket. Covers, Raise media and drafts: localStorage / blob URLs                                    | `raises` rows with `status='draft'`, more Storage buckets                                                                    |
| Notifications, follows, saved | Mocks plus persisted stores                                                                                                                    | Tables with RLS and Realtime for notifications                                                                               |

## Individual auth (live)

Individual accounts use the Supabase project in `.env.local`. Institution sign-up and the demo institution/admin personas are still simulated.

- **Database:** `supabase/migrations/0001_profiles.sql` (run once in the SQL editor) creates `public.profiles`, a `handle_new_user` trigger that inserts a row on sign-up, RLS (public read, owner-only insert/update) and column grants so the browser can't change `role`, `status`, `verification` or `account_type`.
- **Code:** `lib/supabase/client.ts` (browser client; `null` when env vars are missing, so the app falls back to the demo), `lib/supabase/server.ts` (for future server reads), `lib/supabase/auth.ts` (profile ↔ `User` mapping, `saveProfile`, error copy).
- **Session:** `components/providers/providers.tsx` subscribes to `onAuthStateChange` and writes the signed-in user into `useSession` (`authSource: "supabase"`). Tokens stay in Supabase's cookies. When the site is embedded in a cross-site iframe (e.g. a preview panel), `client.ts` switches those cookies to `SameSite=None; Secure; Partitioned`, because browsers drop the default `Lax` cookies there. Without this, every write fails with "permission denied".
- **Flows:** sign-up → confirmation email → `/auth/callback` (PKCE code or `token_hash`) → onboarding → `profiles`. Also covered: sign-in, resend confirmation, code entry (if the email template includes `{{ .Token }}`), forgot/reset password, change password, change email, and profile and onboarding saves.
- **Dashboard settings:** Authentication → URL Configuration: set the Site URL to the deployed origin and add `<origin>/**` for every origin (localhost, preview, production) to the Redirect URLs.
- **Phase 0 (`supabase/migrations/0002_phase0.sql`):** the `avatars` bucket with owner-folder policies; `delete_my_account()` (security definer; Settings → Delete account calls it after removing the user's photos); `is_admin()`; a sign-up trigger that also reads Google's `full_name`/`picture`. Google sign-in, Turnstile CAPTCHA, branded email templates (`supabase/templates/`) and `src/proxy.ts` (session refresh for `/admin`) are wired. Setup steps: `docs/phase-0-setup.md`.

## Swap points

1. `src/services/raises.service.ts`: `raisesService.list/getBySlug/getById` are already async and return the `Paginated<RaiseWithCreator>` / `RaiseWithCreator` shapes in `services/types.ts`. Replace their bodies with Supabase queries.
2. Synchronous helpers (`featured`, `byCreator`, `related`, `suggestions`, `getByIdSync`) exist for the mock. Convert their callers to async RSC fetches or TanStack Query hooks when switching.
3. Read directly from `mocks/` today, so add services for them: `notifications`, `contributions`, `analytics`, `admin` (reports, tickets, disputes, audit), `users`, `categories`.
4. `stores/session-store.ts` already mirrors the Supabase session for individual accounts (see **Individual auth** below). `saved`, `activity` and `draft` move to tables, and the stores become optimistic caches (TanStack Query mutations).
5. Env is validated in `src/lib/env.ts`. See `.env.example` and `src/lib/supabase/README.md`.

## Suggested schema (sketch)

```
profiles(id uuid pk → auth.users, username unique, name, avatar_url, cover_url, country, role text check in ('member','admin'),
         account_type text check in ('individual','institution'), bio, skills text[], interests text[], is_public bool,
         status text check in ('active','restricted','suspended'), verification text, created_at)
creators(id, profile_id → profiles, headline, bio, location, links jsonb)
categories(id, slug unique, name, icon, enabled bool, sort int)
raises(id, creator_id, slug unique, title, excerpt, story text, category_slug, tags text[], currency char(3),
       goal_minor bigint, deadline timestamptz not null, funding_model text check in ('fixed','flexible'),
       flexible_outcome text, need_summary text, substitutions text,
       status text check in ('draft','pending','active','completed','unsuccessful','rejected','cancelled'),
       review_note text, created_at, published_at)
raise_media(id, raise_id, path, sort)            raise_breakdown(id, raise_id, label, amount_minor, spec)
raise_evidence(id, raise_id, path, kind)        raise_extensions(id, raise_id, new_deadline, reason, status, decided_by)
raise_updates(id, raise_id, title, body, created_at)
contributions(id, raise_id, contributor_id null,  -- null = guest
              amount_minor, currency, fee_minor, processing_minor, anonymous bool, message,
              status text check in ('pending','succeeded','failed','refunded'), psp_ref unique, created_at)
-- No creator payouts for goods (Development Proposal §6): Commonplace pays vendors directly.
vendors(id, name, categories text[], location, coverage text[], verification, status, created_at)
fulfilments(raise_id pk, vendor_id → vendors, stage text, assigned_by, vendor_payment_ref)
fulfilment_events(id, raise_id, stage, note, created_at)
refunds(id, raise_id, contribution_id, reason, status, psp_ref, created_at)
institutions(id, slug unique, owner_id → profiles, name, kind, tagline, mission, description, industry, location, website,
             verification text check in ('unverified','pending','verified'), contact_email, created_at)
opportunities(id, slug unique, org_id → institutions, type, title, summary, description text[], amount_min_minor,
              amount_max_minor, currency, compensation, location, remote bool, eligibility text[], required_documents text[],
              instructions, selection_criteria text[], opens_at, closes_at, status, apply_on_platform bool, external_url)
-- Opportunities Feed (external listings)
opportunity_sources(id, name, domain, homepage, method text check in ('api','feed','partner','manual'), basis text not null,
                    status text check in ('trusted','probation','paused'), categories text[], check_every_hours int, last_sync_at)
external_listings(id, slug unique, source_id → opportunity_sources, url not null, external_id, dedupe_key, title, organisation,
                  summary, description text[], type, location, remote bool, regions text[], eligibility text[], amount_min_minor,
                  amount_max_minor, currency, compensation, closes_at null, posted_at, fetched_at, last_checked_at,
                  availability text check in ('active','expired','unavailable'), category_slugs text[], skills text[],
                  review text check in ('pending','approved','rejected','duplicate'), reviewed_by, review_reason,
                  unique (source_id, external_id))
listing_checks(id, listing_id, http_status, availability, checked_at)    listing_reports(id, listing_id, reporter_id null, reason, details, status, created_at)
saved_opportunities(profile_id, opportunity_id null, external_listing_id null, created_at)
opportunity_events(id, profile_id null, anon_id, type text check in ('visit','view','save','outbound','report'), listing_ref, created_at)
applications(id, opportunity_id, applicant_id, status, pitch, answers jsonb, documents text[], decision_note, submitted_at)
application_events(id, application_id, status, note, created_at)  · review_notes(application_id, org_id, body)
posts(id, author_profile_id null, author_org_id null, kind, body, media jsonb, raise_id null, opportunity_id null,
      pinned bool, created_at) · post_likes · post_reposts · post_bookmarks · comments(id, post_id, author_id, body)
follows(follower_id, followee_profile_id null, followee_org_id null) · saves(profile_id, raise_id) · notifications(id, profile_id, type, title, body, href, read_at)
reports(id, kind, target_id, reporter_id, reason, details, status, priority)
tickets(id, requester_id, subject, status) · ticket_messages(...) · disputes(id, contribution_id, opener_id, reason, status)
audit_logs(id, actor_id, action, target, entity_id, reason, created_at)   -- append-only
```

**Money:** store **integer minor units** (`bigint`) plus an ISO currency. The mocks use whole units for readability, and `config/fees.ts` rounds to 2dp only for display. Never sum across currencies. The UI already avoids this, labelling per-currency totals or showing counts and percentages.

**Raised totals:** derive them from `succeeded` contributions (a view or trigger-maintained column). Never accept them from the client.

## RLS outline

- `raises`: public read where `status in ('active','completed','unsuccessful')`. Owners read and write their own drafts. Status transitions to `active`/`rejected` are **admin-only** via a security-definer function that also writes `audit_logs`.
- `contributions`: inserts happen only from the PSP webhook (service role). Contributors read their own. Creators read contributions to their Raises, **with the name masked when `anonymous`**. Public views expose only non-anonymous names and messages.
- `profiles`: users update their own row except `role`, `status` and `verification`.
- `audit_logs`: insert via functions only, with no update or delete.
- `opportunities`: insert/update only by members of a **verified** institution (check in a security-definer function, not just RLS on `status`).
- `applications`: applicants read their own; institution members read applications to their opportunities; status changes by the institution only, and every change writes an `application_events` row.
- `fulfilments`, `vendors`, `refunds`: admin-only writes. Recipients read their own fulfilment stage and may set `fulfilled` only from `delivered` (confirm receipt).

## Payments flow (target)

1. Server action creates the contribution (`pending`) and a PSP intent and returns a client secret.
2. PSP hosted fields confirm on the client.
3. The webhook verifies the signature, then marks the row `succeeded`/`failed` and updates totals and notifications.
4. The success page polls or subscribes for the final status (the current UI already has `processing → success/failed` phases).
