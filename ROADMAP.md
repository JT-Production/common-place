# Commonplace — integration roadmap

_Last updated: 30 Nov 2026 (cleanup pass: admin console + support on real data)_

What's real today, what's still simulated, and the order to connect the rest. Each phase builds on the one before it. Within a phase, work top to bottom.

**Legend:** ✅ live · 🟡 partly live · ⬜ simulated (works in the demo, nothing saved to a server)

---

## Where we are

| Area                                                                                 | Status | Notes                                                                                                   |
| ------------------------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------- |
| Individual sign-up, email confirmation, sign-in, password reset                      | ✅     | Supabase Auth                                                                                           |
| Profiles + onboarding, public profiles, portfolio (Work tab)                         | ✅     | `0001`, `0004`                                                                                          |
| Change password / email, edit profile, account deletion                              | ✅     | `0002`                                                                                                  |
| Profile photos, post images, Raise media and evidence uploads                        | ✅     | Supabase Storage (`0002`, `0004`, `0005`)                                                               |
| Admin role, separate admin sign-in at `/admin`                                       | ✅     | `profiles.role`, checked in the database                                                                |
| CAPTCHA (Turnstile), Google sign-in, branded email (Resend)                          | 🟡     | Code done; needs dashboard setup ([guide](docs/phase-0-setup.md))                                       |
| Opportunities Feed (sources, listings, review, saves, reports, metrics)              | ✅     | `0003`; automated source sync + availability checker need scheduling ([guide](docs/phase-1-2-setup.md)) |
| Posts, likes, reposts, comments, follows, bookmarks, notifications                   | ✅     | `0004`, Realtime for the bell                                                                           |
| Raises (create, review, publish, updates, extensions, saves, leaderboard)            | ✅     | `0005`; schedule `close_ended_raises` ([guide](docs/phase-3-setup.md))                                  |
| Admin console: overview, users, verification, reports, support, audit log, analytics | ✅     | `0006` ([guide](docs/admin-support-setup.md))                                                           |
| Support tickets                                                                      | ✅     | `0006`                                                                                                  |
| Identity verification (government ID, reviewed by hand)                              | 🟡     | `0007`: ID upload + admin queue; needs running ([guide](docs/orgs-verification-setup.md))               |
| Contact form → admin Support, suspended creators' Raises hidden, 2FA removed         | 🟡     | `0007`                                                                                                  |
| Link previews (Open Graph images), sitemap.xml, robots.txt                           | ✅     | Set `NEXT_PUBLIC_SITE_URL` in production                                                                |
| Star Radar (participation stars, levels, radar on profiles, admin-tunable rules)     | 🟡     | `0008`: code done; run the migration ([guide](docs/stars-sharing-setup.md))                             |
| Shareable Raises (share panel, channel links, preview cards, visit stats by source)  | 🟡     | `0008`; set `NEXT_PUBLIC_SITE_URL` ([guide](docs/stars-sharing-setup.md))                               |
| Contributions & payments, refunds, disputes                                          | ⬜     | "Contributions opening soon" until Phase 4                                                              |
| Payouts & proof of purchase                                                          | ⬜     | Demo only (Phase 5)                                                                                     |
| Organisation logins, verification, opportunities & applications                      | 🟡     | `0007`: code done; run the migration ([guide](docs/orgs-verification-setup.md))                         |
| Vendors & fulfilment                                                                 | ⬜     | Switched off for the MVP                                                                                |
| Error monitoring, product analytics, search index                                    | ⬜     | Phase 8                                                                                                 |

---

## Phase 0 — Finish the auth foundations _(code done · setup in progress)_

Small jobs that make the accounts you have production-ready. Do these before inviting real users.
**The code is in place. The remaining steps are dashboard and DNS setup, walked through in [`docs/phase-0-setup.md`](docs/phase-0-setup.md).**

| #   | Item                                                                                                                                                                                                                                           | Code | Your setup                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------- |
| 1   | **Branded email via custom SMTP (Resend).** Templates for Confirm signup, Reset password, Change email and Magic link are in `supabase/templates/`.                                                                                            | ✅   | Resend account + a sending domain (DNS) → Supabase SMTP → paste templates |
| 2   | **Production URL.** Vercel, free `.vercel.app` for now.                                                                                                                                                                                        | ✅   | Deploy → Supabase Site URL + Redirect URLs                                |
| 3   | **Profile photos.** `avatars` bucket (public read, owner-only writes, 2MB, JPG/PNG/WebP); photos are cropped to a 512px square in the browser. Works in onboarding and profile edit.                                                           | ✅   | Run `0002_phase0.sql`                                                     |
| 4   | **Real admin role.** `src/proxy.ts` refreshes the session. `/admin` has its own admin sign-in and checks `profiles.role` (server first, browser fallback). Demo personas sit behind `NEXT_PUBLIC_DEMO_MODE`: on in preview, off in production. | ✅   | Promote yourself with SQL                                                 |
| 5   | **Account deletion.** `delete_my_account()` security-definer function (no service-role key in the app). Photos are removed first, and the profile cascades.                                                                                    | ✅   | Run `0002_phase0.sql`                                                     |
| 6   | **Bot protection.** Cloudflare Turnstile on sign-up, sign-in, resend and password reset; inactive until the site key is set.                                                                                                                   | ✅   | Turnstile keys → Vercel env → Supabase Attack Protection                  |
| 7   | **Google sign-in.** The button appears automatically once the provider is enabled in Supabase.                                                                                                                                                 | ✅   | Google Cloud OAuth client → Supabase                                      |

**Done when:** a stranger can sign up on the live domain, receive a branded email within seconds, upload a photo, and an admin can only reach `/admin` if the database says so.

---

## Phase 1 — Opportunities Feed on Supabase ✅

**Why first:** the UI is already built. It involves no money, KYC or legal risk. And it's the brief's main lever for repeat visits. Its success measures (visits, saves, outbound clicks, % active) need real data to mean anything.

1. **Migration `0003_opportunity_feed.sql`.** It will create:
   - `opportunity_sources` and `external_listings` (with `dedupe_key` and a unique `(source_id, external_id)`);
   - `listing_checks`, `listing_reports`, `saved_opportunities` and `opportunity_events`;
   - RLS: anyone can read approved listings; signed-in users manage their own saves and reports; only admins see the queue and can moderate.

   The draft schema is in `docs/backend-integration.md`.

2. **Swap mocks for queries.** Replace `mocks/external-opportunities.ts` and the browser `cp-opportunity-feed` store with Supabase reads and writes (TanStack Query). The `FeedItem` shape stays the same, so the cards, filters and personalisation don't change.
3. **Admin tools against the database.** Review queue (approve / reject / duplicate), re-check, expire, remove, pause source, resolve reports. Every action writes to `audit_logs`.
4. **Manual "Add listing" form** in admin. This is the MVP ingestion path: paste a URL, fill in the fields, and the listing goes to review.
5. **First automated source.** One Supabase Edge Function per approved API or RSS feed, run on a schedule (pg_cron). It inserts new items as `pending`, never straight into the feed.
6. **Availability checker.** A scheduled Edge Function that re-checks each listing based on its source's `check_every_hours`:
   - a 404 or "closed" page → `unavailable`;
   - past `closes_at` → `expired`;
   - otherwise update `last_checked_at`.
7. **Events.** Log visit, view, save, outbound and report into `opportunity_events` (anonymous id for signed-out visitors). Build the admin overview from SQL views instead of demo figures.

- _You provide:_ the first **3–5 real sources**, plus for each the permission or terms that allow listing (API agreement, RSS terms, partnership or written OK). Brief §6 makes this a hard requirement.
- _Decide:_ who reviews listings and how fast, and whether trusted sources can skip review later.

**Done when:** a new listing from a real source appears in the review queue on its own, an admin approves it, a user sees it in "For you", saves it, clicks through, and the admin overview counts all of that.

---

## Phase 2 — Profiles & social basics ✅

1. Public profile pages (`/u/[username]`) read from `profiles`. Privacy settings are enforced in RLS.
2. Follows (people and organisations), then the Home feed reads from followed accounts.
3. Posts, likes, reposts, comments and bookmarks, with image posts in Storage.
4. Notifications table + Supabase Realtime for the bell. Optional email digests later.
5. Move skills, socials and portfolio from `profiles.details` into proper columns or tables if you need to search them.

**Done when:** two real users can follow each other, post, comment and get notified.

---

## Phase 3 — Raises _(~2–3 weeks)_ ✅ code done — run `0005_raises.sql` (see `docs/phase-3-setup.md`)

1. Tables: `raises`, media, breakdown, evidence, updates and extensions, with the statuses from `docs/backend-integration.md`.
2. Create Raise wizard saves drafts server-side; media and evidence go to Storage via signed upload URLs.
3. Submit → admin review queue → publish / reject (with a reason) → creator notified.
4. Raise pages, explore and leaderboard read from the database. Totals are always **derived from successful contributions**, never sent by the browser.
5. Raise updates and deadline-extension requests.

- _Decided (see `docs/decisions.md`):_ ID verification before payout (not to publish); one extension of up to 7 days, admin-approved, supporters notified; USD only; approved Raises go live with "Contributions opening soon" until Phase 4. _Still open:_ fees.

---

## Phase 4 — Payments & contributions _(~2–3 weeks + compliance)_

1. **Payment provider.** Paystack or Flutterwave suit Nigeria-first launches; add Stripe later for international cards.
2. **Checkout.**
   - The server creates the payment, and the provider's hosted fields collect card details: card data never touches our servers.
   - **Webhooks are the source of truth**: a contribution is only `succeeded` after a verified webhook.
3. Guest contributions, receipts by email, and anonymous / message options.
4. Refunds driven by Raise outcome (fixed target missed, cancelled), processed through the provider's API, plus disputes.
5. Store money as integer minor units with a currency code. Never add up different currencies.

- _You provide:_ a business entity and payment provider account (KYB), a settlement bank account, and legal review of terms and refund policy.
- _Decide:_ platform fee and processing-fee pass-through, refund timelines, and which currencies to accept at launch.

---

## Phase 5 — Payouts & proof of purchase _(MVP, ~1–2 weeks)_

**MVP decision:** Commonplace does not buy items for creators. A funded Raise is paid out to the creator (minus fees), and the creator must post proof — a receipt and/or photo — within 14 days. Proof is shown publicly on the Raise; admins accept it or flag the Raise.

1. Payout accounts verified by the payment provider (e.g. Paystack subaccounts/transfer recipients) — never stored by us.
2. Payout on funding (or at the deadline for flexible Raises), recorded with the provider's transfer reference.
3. `raise_proofs` table + a private-upload/public-read storage bucket; proof due date = payout + 14 days.
4. Admin queue: review, accept, flag (reason shown to creator), remind overdue; repeat or serious cases go to enforcement (Phase 7). All in `audit_logs`.

The UI for this is built on sample data (`COMMONPLACE_FULFILMENT = false` in `src/config/fulfilment.ts`).

_Later (switched off):_ the original vendor model — Commonplace assigns a partner vendor, pays them directly and tracks delivery. Its UI is kept behind the same flag.

---

## Phase 6 — Institutions & Commonplace opportunities ✅ code done — run `0007_orgs_verification.sql`

1. ✅ Organisation sign-up on Supabase: each organisation has its own login (`account_type = 'institution'`) and an `organisations` row. _Team members: later._
2. ✅ Light verification: website, official email and a description, checked by hand in `/admin/institutions`. No certificate upload.
3. ✅ Verified organisations publish grants, opportunities and sponsorships straight away (`org_opportunities`); admins can unpublish. Followers are notified.
4. ✅ Applications: apply form with documents in private Storage, status pipeline, private reviewer notes, in-app notifications. _Emails to applicants: with Resend._

---

## Feature: Star Radar & Shareable Raises ✅ code done — run `0008_stars_sharing.sql`

1. ✅ Star ledger in the database (`star_events`): awards come only from triggers after a saved action, with daily, weekly and lifetime caps and dedupe. Stars are reversed when content is removed or undone. No stars for opening the app or idle time.
2. ✅ Admin → Star Radar: points, caps, on/off, levels and radar scale without a code change. Admins can reverse single awards, and every change is audited.
3. ✅ Star Radar card on every profile (empty state, level progress, text equivalent). Activity history is private to the member.
4. ✅ Share Raise: copy link, native share, WhatsApp, X, Facebook, LinkedIn, Telegram and email. Shown on the "Your Raise is live" screen, the Raise page and My Raises.
5. ✅ Private visit counts per day and source (no visitor identities). _Conversion to contributions: after Phase 4._
6. ⬜ Out of scope by design: leaderboards for stars, seasons, redemption, paid boosts, referral rewards.

---

## Phase 7 — Trust, safety & verification _(ongoing; start before payments go live)_

1. One `reports` table for every kind (Raise, post, user, listing) and a server-side moderation queue. Every action is audited.
2. Identity verification through a provider (Nigerian options include Smile ID, Dojah and Prembly). Store results, **not** raw ID images. _MVP: members upload a government ID to a private bucket and an admin checks it by hand (`0007`)._
3. Rate limits on posting, reporting and applying; abuse detection on new accounts.
4. Data protection: Nigeria Data Protection Act 2023 duties — a privacy notice, consent, data-subject requests and breach process — plus a data-retention policy.

---

## Phase 8 — Launch readiness _(~1 week, overlaps with the above)_

- Separate **staging** and **production** Supabase projects; migrations run from the repo, not by hand.
- Error monitoring (e.g. Sentry) and product analytics (e.g. PostHog).
- Automated tests in CI: the Playwright flows (sign-up → onboarding, feed filters, admin review) on every change.
- ✅ SEO: sitemap, Open Graph images, `noindex` where appropriate (done in the MVP batch).
- Backups (Supabase point-in-time recovery on a paid plan), uptime alerts, a status page.
- Replace demo images and avatars (Unsplash/pravatar) and remove the demo banners.

---

## Suggested order at a glance

```
Phase 0  Auth foundations           ✅ code done, dashboard setup in progress
Phase 1  Opportunities Feed backend ✅
Phase 2  Profiles & social          ✅
Phase 3  Raises                     ✅
         Cleanup: admin console + support on real data ✅
Phase 4  Payments                   ← needs business/legal setup started early
Phase 5  Payouts & proof (vendor fulfilment later)
Phase 6  Institutions & applications
Phase 7  Trust & safety             ← runs alongside, must be ready before Phase 4 goes live
Phase 8  Launch readiness
```

**Start early (they take calendar time, not code):** payment provider KYB (Phase 4), source permissions for the feed (Phase 1), an email domain with DNS access (Phase 0), and legal review of terms, privacy and refunds.
