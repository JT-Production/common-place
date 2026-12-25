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
