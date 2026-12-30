# Decisions

## Product questions left open (from the PRD) and how the UI handles them

| Open question                     | UI today                                                                                                                                                                           | Where to change                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Fees and who pays**             | `platformFeeRate: 0`, illustrative processing estimate, optional "cover the fees". Labelled _undecided_ on pricing, checkout and trust pages                                       | `src/config/fees.ts` (all fee UI reads from it)                                                 |
| **Fixed vs flexible targets**     | Decided (Development Proposal §4.2): fixed by default; flexible only with a disclosed outcome approved at review. Deadline required, 7-day default; extensions need admin approval | `Raise.fundingModel`, `config/fulfilment.ts`, `/admin/extensions`                               |
| **Refunds / cancellations**       | Conditions decided (`refundRules`): fixed target missed, cancelled before procurement, fulfilment impossible. **Processing time is still open** and never promised                 | `config/fulfilment.ts`, `/admin/refunds`                                                        |
| **Guest contributions**           | Allowed in checkout (email only)                                                                                                                                                   | Checkout details step; `contributions.contributor_id` nullable; admin settings toggle (UI only) |
| **Verification requirements**     | Verification UI exists; publishing is not gated on it; admin settings toggle (UI only)                                                                                             | Settings verification tab, admin review checklist                                               |
| **Payout model**                  | Decided: **no creator payouts for goods.** Commonplace assigns a verified vendor and pays them directly; the recipient confirms receipt. Payout UI was removed                     | `/admin/fulfilment`, `/admin/vendors`, My Raises → Fulfilment                                   |
| **Launch countries / currencies** | 7 currencies (USD, EUR, GBP, NGN, KES, GHS, CAD) in `config/site.ts`; no country restrictions                                                                                      | `siteConfig`, `currencies`                                                                      |
| **Grants, investment**            | Grants and other opportunities are built (basic, per the product direction). Investment stays excluded                                                                             | `/opportunities`, `/workspace`                                                                  |
| **Promoted Raises**               | No promoted placement is shown. Admin flag notes they must be labelled                                                                                                             | Admin settings                                                                                  |
| **Name / jurisdiction**           | "Commonplace" is centralised in `siteConfig`; legal pages are placeholders marked as such                                                                                          | `config/site.ts`, `/terms`, `/privacy`                                                          |

| **Institution verification** | Required before publishing (Development Proposal §8). Admin verifies in `/admin/institutions`; workspace Publish is disabled until then | `Institution.canPublish` |
| **Direct messages** | Not built: a later phase per the product direction | — |
| **OAuth social links** | UI distinguishes manual links, connected accounts and identity-verified profiles; actual OAuth is Phase 3 | `features/profile/social-links.tsx` |

## Engineering decisions

- **npm instead of pnpm.** pnpm and corepack weren't usable in the build environment, so the repo ships a `package-lock.json`.
- **No `cacheComponents`.** It was removed from the scaffold config to keep Server Component data flow simple while data is mocked. Revisit once services are real.
- **Fixed demo date.** `TODAY = 2026-11-30T12:00Z` keeps countdowns, "x days left" and relative times stable and SSR-safe.
- **Deterministic mocks.** `lib/seeded.ts` generates repeatable series, so server and client render identically.
- **Persisted stores with `skipHydration`.** This avoids hydration mismatches; components render a skeleton or neutral state until `useHydrated()`.
- **DotChart over Recharts by default.** It matches the dotted visual language, is accessible and has no bundle cost. Recharts is lazy-loaded only for the creator analytics area chart.
- **Motion used once.** The checkout success checkmark is the only animation, and it respects reduced motion. Everything else is CSS transitions, disabled under `prefers-reduced-motion`.
- **Admin is a URL segment, not a route group.** Its own layout and guard keep it isolated from the member shell.
- **Admin moderation is memory-only.** Overrides reset on reload, which makes clear it is a simulation and keeps demos repeatable.
- **Notifications scoped by role (demo).** Creator-specific notifications only show to users who own Raises (`creatorOnly` flag).
- **Analytics without invented metrics.** Admin analytics shows counts and percentages calculable from data. Cross-currency sums are avoided or labelled "summed nominally (demo)".
- **No fabricated social proof.** The homepage shows an "Example Raise" rather than platform stats or testimonials.

- **An account and a short onboarding are required before creating a Raise.** Supporters can browse and contribute (including as guests) without an account. Creators must sign up, verify email and add a name, headline, location and at least one category, because supporters back people as much as projects. Onboarding is two steps for everyone: **profile → interests**. There is no "what brings you here" question, because one account can do everything (post, raise, support, apply) and onboarding choices must not restrict what a user can do (product direction §9). Arriving from "Start a Raise" only changes the progress strip and the final button. Identity verification is encouraged but **not** required to publish (still an open PRD decision).
- **Opportunities Feed (feature brief).** Commonplace listings and external listings share one `FeedItem` shape (`features/opportunities/feed.ts`), so filters, personalisation and cards treat them the same. Labels always say **On Commonplace** or **External**, external pages always show the source, last-checked date and a "not hosted or endorsed" notice, and they link only to the original page (`rel="nofollow"`, no referrer). External detail pages are `noindex` so they never compete with the original. Duplicates are merged, with the Commonplace copy preferred. A listing not checked for 7 days gets a "not recently checked" warning; expired or unavailable listings stay reachable (so saved links work) but are hidden from "Open now". Personalisation is a transparent client-side score from interests, skills and location, and every card explains why it was picked. Admin review is manual for the MVP. Demo sources are fictional and use the reserved `.example` domain.
- **Visitors start signed out.** Seeded personas stay one click away on `/sign-in`.

## Known limitations

- 7 ESLint warnings (`react-hooks/incompatible-library`): React Compiler skips memoising components that use React Hook Form's `watch()`. This is expected and harmless.
- Uploaded images are blob URLs and are not saved in drafts. Seeded images come from Unsplash, and avatars from pravatar (demo only, replace before launch).
- A Raise submitted from a newly signed-up account isn't added to that account's _My Raises_ yet: submission is simulated and the list reads from seeded mock data.
- Locally created posts, applications and opportunities live in this browser only (`cp-social`, `cp-opportunities`). Feed moderation, reports and tracking events live in `cp-opportunity-feed`.
- External listings are mock data. Ingestion, scheduled availability checks and real event analytics need the backend work in `ROADMAP.md`.
- A new institution's organisation profile edits are not persisted (the form is simulated).
- No automated test suite yet. Suggested next step: Playwright smoke tests over `docs/routes.md` and Vitest for `calculateFees`, formatters and Zod schemas.

## Phase 0: auth foundations (Nov 2026)

- **Demo mode flag.** `NEXT_PUBLIC_DEMO_MODE=true` keeps the seeded personas, persona switching and local institution sign-up for previews.
  - Production leaves it unset. Leftover demo sessions are dropped on load, and `/admin` is gated on the server by `profiles.role = 'admin'`. Non-admins get a 404, so the console isn't advertised.
  - Without Supabase env vars, demo mode is forced on.
- **Account deletion without a service-role key.** A `security definer` function `delete_my_account()` deletes only `auth.uid()`.
  - This keeps the service-role key out of the app entirely until a later phase genuinely needs it.
  - Photos are removed from Storage first, because Storage objects don't cascade.
- **Photos are resized in the browser** to a 512px WebP square before upload. Originals can be up to 10MB, but the bucket enforces 2MB.
  - Each upload gets a new file name, so cached old photos never show, and older files are cleaned up.
  - Demo accounts keep a data URL in the browser instead.
- **Email links use `token_hash` on the Site URL** rather than `{{ .ConfirmationURL }}`. The PKCE code exchange only works in the browser that started sign-up; token links work on any device.
  - Trade-off: links always open the live site, even for preview sign-ups.
  - The intended post-sign-up destination is remembered in `localStorage` (`cp-auth-next`).
- **CAPTCHA activates only when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set.** Deploy the key before enabling CAPTCHA in Supabase, or auth calls fail.
- **Social buttons are driven by Supabase's public `/auth/v1/settings`.** Enabling Google in the dashboard shows the button with no redeploy, and disabled providers never show a dead button.
  - Inside an iframe (sandbox preview), OAuth opens in a new tab because Google blocks framing.
- **`src/proxy.ts` refreshes the session only for `/admin` and only outside demo mode.**
  - The preview runs in a cross-site iframe, where server-set cookies are unreliable.
  - Extend the matcher as more pages read user data on the server.

## Raises MVP: pay the creator, require proof (30 Nov 2026)

- **Commonplace no longer buys items for creators in the MVP.** Funds from a funded Raise, minus fees, go to the creator's payout account.
- **Proof of purchase is required within 14 days** (`PROOF_DEADLINE_DAYS`): a receipt and/or photo plus a note, shown publicly on the Raise.
- **Admins review proof** (Admin → Payouts & proof): accept, flag with a reason (the creator can post new proof), or remind when overdue.
- **The vendor model is switched off, not deleted.** `COMMONPLACE_FULFILMENT` in `src/config/fulfilment.ts` brings back vendor assignment, delivery tracking, the Vendors page and Delivery details.
- Settings → Delivery details is replaced by Payout account (display-only until Phase 4).

## Phase 3: Raises on the database (30 Nov 2026)

Decided with the product owner before building:

- **Identity verification is required before payout, not before publishing.** Anyone with an active account can submit a Raise; admins see the creator's verification status in the review checklist. The payout gate lands with Phase 5.
- **One deadline extension per Raise, up to 7 days.** The creator gives a reason, an admin approves or declines, and on approval the creator and every supporter (people who saved it, plus anyone with a succeeded contribution) are notified. Enforced in the database: `raise_extensions.raise_id` is unique and a check keeps `new_deadline ≤ old_deadline + 7`.
- **USD only at launch.** `raises.currency` and `contributions.currency` are checked to `'USD'`; the wizard offers only USD. Adding currencies later means widening those checks and the Zod enum.
- **Before payments exist, approved Raises are live.** They are public, shareable and saveable; the Contribute button reads "Contributions opening soon" and `/contribute/[id]` explains the same. Payments switch on in Phase 4.
- **Fees are still undecided** (`platformFeeRate: 0` in `src/config/fees.ts`).

How it's built:

- **Status changes only happen in security-definer functions:** `submit_raise` (creator: draft/rejected → pending, with full server-side validation), `withdraw_raise` (creator: pending → draft), `review_raise` (admin: pending → active, or → rejected with a reason of 10+ characters), `cancel_raise` (admin), `request_raise_extension` (creator) and `decide_raise_extension` (admin). Each writes `audit_logs` and notifies the right people. The browser has no column grant on `status`, slug, totals, `featured` or review fields.
- **"Rejected" means "changes requested".** The creator sees the reason, edits in the wizard (`/create-raise?edit=<id>`) and resubmits. `cancelled` is the terminal take-down.
- **After submission, only the summary and story can change** (a trigger blocks title, target, deadline, need and funding-model edits by the creator). Bigger changes go through support.
- **Totals are derived, never sent.** `raises.raised_minor` and `contributor_count` are recomputed by a trigger on `contributions` from `status = 'succeeded'` rows only. Contributions have no insert/update policy at all: only the Phase 4 payment webhook (service role) writes them.
- **Money is bigint minor units** (cents) in the database; the app keeps whole-currency numbers and converts at the boundary (`src/lib/backend/raises.ts`).
- **Storage:** images go to the public `raise-media` bucket (resized in the browser to ≤1600px WebP); evidence goes to the private `raise-evidence` bucket and is opened by admins through 5-minute signed URLs. Both use per-user folders (`<uid>/…`). Uploads use the signed-in session's Storage RLS rather than separately minted signed upload URLs — same guarantee (only your own folder, size and MIME limits enforced by the bucket) with one fewer round-trip.
- **Evidence is private.** Only the creator and admins can read evidence rows and files; the public page no longer lists evidence names for real Raises.
- **Drafts live in the account.** Each "Continue" saves the draft server-side, so it can be resumed on another device; the newest draft is offered on `/create-raise`.
- **Ending Raises:** `close_ended_raises()` marks active Raises past their deadline `completed` (fixed: target met; flexible: anything raised) or `unsuccessful`. Schedule it daily with pg_cron (see `docs/phase-3-setup.md`).
- **Leaderboard:** `supporter_leaderboard()` ranks people by Raises backed (counts only, never amounts; anonymous contributions excluded). It's empty until contributions open.
- **Not in Phase 3:** payout proofs stay in the browser (`proof-store`) until payouts exist (Phase 5); admin analytics, payouts and the overview dashboard still show demo figures.

## Admin console has its own sign-in

`/admin` is the admin's front door, separate from the member sign-in (`/sign-in`):

- A verified admin (checked on the server by `isServerAdmin` when the session cookie arrives) goes straight
  into the console.
- Everyone else gets a standalone **Admin sign-in** page (`AdminAccess`), with no member sidebar or navigation.
  It re-checks the session and `profiles.role` in the browser, which also covers admins whose cookie doesn't
  reach the server (some browsers and embedded previews).
- A member who signs in there is signed straight back out with "This account doesn't have admin access".
  A member who is already signed in sees "You're signed in as … which isn't an admin account", with
  "Sign in with an admin account" and "Back to Commonplace".
- The member sign-in never sends members to `/admin`, even with a stale `next=/admin`. Admins who sign in there
  land on `/admin`.
- `src/proxy.ts` only refreshes the session cookie. It no longer redirects or returns 404s.
- The real protection for admin data is unchanged: RLS and the `is_admin()` checks inside the admin RPCs.

## MVP batch: organisations, verification, contact form, sharing (0007)

- **Organisations have their own login.** One email + password per organisation (`profiles.account_type = 'institution'`),
  created at sign-up with `org_name`/`org_kind` metadata; the `handle_new_user` trigger creates the `organisations` row.
  Google sign-ups are always individual accounts. Organisation logins can't create Raises or apply to opportunities.
  Team members come later.
- **Light organisation verification.** Website, official email and a 30+ character description, checked by hand in
  `/admin/institutions` (the admin sees whether the email domain matches the website, as a hint only). No certificates.
  Changing the name, website or email while verified sends the organisation back to pending.
- **Verified organisations publish without approval;** admins can unpublish with a reason (shared with the
  organisation) and restore. Followers of the organisation are notified the first time an opportunity is published.
- **Applications** go through `apply_to_opportunity`, which checks the opportunity is open, the applicant is an
  active individual, required documents are all attached (matched by label) and every file is in the applicant's own
  folder of the private `application-docs` bucket. Status moves only through `decide_application`
  (submitted → under review → shortlisted → accepted/rejected → completed; a rejection needs a note). Reviewer notes
  are private to the organisation.
- **Public pages read anonymously on the server** (`orgs-server.ts`), so opportunity and organisation pages, metadata
  and OG images work without cookies. Drafts and unpublished opportunities fall back to a client read so the owner (or
  an admin) can preview them.
- **Identity verification = one government ID, no selfie,** uploaded to the private `identity-docs` bucket and checked
  by an admin in `/admin/verification`. Declines carry a reason the member sees. Required before a Raise payout, not
  before publishing. One pending request at a time, three attempts a day.
- **2FA removed** for now (it was interface-only). Settings → Security offers "Sign out other devices" instead.
- **Contact form** messages are stored (`submit_contact_message`, works signed out, rate-limited per sender/email and
  globally, honeypot field) and listed in Admin → Support → Contact form with a `C-<ref>` number. Replies go out by email.
- **Suspended creators' Raises are hidden** by RLS until the account is reinstated.
- **Sharing:** each Raise, profile, post, opportunity and organisation has a generated 1200×630 card (`src/lib/og.tsx`).
  Satori can't render WebP, so pictures that aren't PNG/JPEG are skipped and the card renders text-only.
  `sitemap.xml` lists public Raises, opportunities, organisations and onboarded profiles (hourly); `robots.txt` keeps
  private areas out. Set `NEXT_PUBLIC_SITE_URL` in production so links are absolute.
- **Known gap:** posts by organisation logins are stored like member posts (not org-authored), so organisation pages
  show opportunities and About only in real mode.
