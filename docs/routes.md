# Routes

The source of truth is `src/app`; `npm run build` lists every route. Legend: **SSG** generated via `generateStaticParams`, **D** dynamic, **C** client-interactive.

## Public marketing — `(public)` (Navbar + Footer)

| Route                                                                                                                    | Notes                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `/`                                                                                                                      | Landing page: hero, example Raise, categories, creators, how it works                    |
| `/categories`, `/categories/[slug]`                                                                                      | **SSG** category pages                                                                   |
| `/how-it-works`, `/about`, `/pricing`, `/trust-safety`, `/help`, `/faq`, `/contact`, `/terms`, `/privacy`, `/guidelines` | Content pages. FAQ and terms describe fulfilment, refund rules and the two account types |

## Social platform — `(social)` (AppShell `variant="social"`; browsable signed out)

| Route                   | Notes                                                                                                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/feed`                 | **C**. Home feed with **For You** and **Following** tabs, category filter, composer (signed in), like / comment / repost / bookmark                                                                                    |
| `/posts/[id]`           | **SSG**. Post detail with comments                                                                                                                                                                                     |
| `/discover`             | **C**. Tabs: people, posts, Raises, opportunities, organisations. URL params `tab, q, category, skill, country`                                                                                                        |
| `/u/[username]`         | **SSG**. Portfolio profile: cover, bio, skills, social links (manual / connected / verified), pinned and featured work, posts, Raises, funding summary, collaborations, badges                                         |
| `/u`                    | Redirects to `/discover?tab=people`                                                                                                                                                                                    |
| `/raises`               | **C**. Raises index; URL params `q, category, sort, status`                                                                                                                                                            |
| `/raises/[slug]`        | **SSG**. The exact need, evidence, breakdown with specs, funding model, deadline, fulfilment tracker, refund rules, updates, privacy-respecting contributors                                                           |
| `/opportunities`        | **C**. Opportunities Feed: Commonplace + approved external listings, de-duplicated. Sort `for-you` (personalised) / `latest` / `closing`; params `q, sort, source, category, type, where, pay, deadline, remote, show` |
| `/opportunities/[slug]` | **SSG**. Commonplace listing (apply CTA) or external listing (`ext-…`: source, last checked, expiry notices, outbound link, report; `noindex`). `lop-…` render client-side                                             |
| `/org/[slug]`           | **SSG**. Organisation profile: verification, opportunities, posts, follow                                                                                                                                              |
| `/leaderboard`          | Supporter leaderboard ranked by **breadth** (creators supported, Raises supported, community actions), never by amount. Only public supporters are listed.                                                             |

Direct messages are intentionally **not built** (a later phase, per the product direction).

## Auth and onboarding

| Route                                 | Notes                                                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `/sign-in?next=`                      | **C**. Any credentials sign in as Tobi (individual). Buttons for **Demo institution** (Kora Audio) and **Demo admin**     |
| `/sign-up?next=&type=institution`     | **C**. Choose **Individual** or **Institution** (institutions add an organisation name). `type=institution` preselects it |
| `/verify-email?email=&next=`          | Simulated OTP. Individuals continue to `/onboarding`; institutions go to `/workspace/profile` to complete verification    |
| `/forgot-password`, `/reset-password` | Simulated                                                                                                                 |
| `/onboarding?next=`                   | Individuals only: profile → interests → done. Finishes at `next` (or the feed)                                            |

Gated in `AppShell` (needs an account plus finished onboarding): `/create-raise`, `/create`, `/applications`, `/opportunities/[slug]/apply`. `next` is validated by `safeNext()`.

## Checkout — `(checkout)`

| Route                   | Notes                                                                      |
| ----------------------- | -------------------------------------------------------------------------- |
| `/contribute/[raiseId]` | Amount → details (anonymous / hide amount) → payment (simulated) → success |

## Individual dashboard — `(app)`

| Route                                 | Notes                                                                                                                                                                                              |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dashboard`                          | Overview: live Raise, stats, opportunity pipeline (saved / applied / shortlisted / accepted / completed), saved Raises, My Raises                                                                  |
| `/create`                             | Post composer and shortcuts (Raise, opportunity search). Institutions are sent to `/workspace/opportunities/new`                                                                                   |
| `/profile`, `/profile/edit`           | Your portfolio, and the editor (bio, skills, interests, social links, featured work, privacy)                                                                                                      |
| `/my-raises`, `/my-raises/[id]`       | Manager tabs: overview, contributors, updates, **fulfilment** (tracker, confirm receipt, need/substitutions, request extension)                                                                    |
| `/my-raises/[id]/edit`                | Edit a Raise                                                                                                                                                                                       |
| `/create-raise`                       | 9-step wizard: category, basics, funding (fixed or flexible with a disclosed outcome; required deadline, 7-day default), story, media, breakdown with specs, need & evidence, requirements, review |
| `/applications`, `/applications/[id]` | Your applications with stage filters (`?stage=`), timeline, institution notes, withdraw                                                                                                            |
| `/opportunities/[slug]/apply`         | Application form: pitch, answers, portfolio link, simulated documents, consent. Blocks institutions, closed opportunities and duplicates                                                           |
| `/saved`                              | Tabs: posts, Raises, opportunities, following (people and organisations)                                                                                                                           |
| `/contributions`, `/notifications`    |                                                                                                                                                                                                    |
| `/settings`                           | Tabs include privacy (public profile, funding summary, leaderboard) and **delivery details** (used by the assigned vendor)                                                                         |
| `/support/*`, `/account-restricted`   |                                                                                                                                                                                                    |

## Institution workspace — `/workspace` (institution accounts only; others are redirected)

| Route                              | Notes                                                                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `/workspace`                       | Verification status, metrics, applicants per opportunity, latest applications                                               |
| `/workspace/opportunities`         | Manage: close, unpublish, reopen or publish drafts                                                                          |
| `/workspace/opportunities/new`     | Create an opportunity with all grant fields. **Publish is disabled until the organisation is verified**; drafts are allowed |
| `/workspace/applications`, `/[id]` | Review queue (`?opportunity=`): mark under review, shortlist, accept / decline (reason shared), complete, internal notes    |
| `/workspace/funding`               | Commitments (upper bound: accepted × max award), awards table, review funnel                                                |
| `/workspace/profile`               | Organisation profile, verification submission (simulated), team note (multi-member is Phase 3)                              |

Institutions visiting `/dashboard`, `/profile`, `/create-raise` or `/my-raises` are redirected into the workspace.

## Admin — `/admin` (simulated admin role)

| Route                                                                          | Notes                                                                                                                                                                    |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/admin`, `/admin/raises`, `/admin/raises/[id]`                                | Overview; Raise review; cancel & refund a live Raise                                                                                                                     |
| `/admin/extensions`                                                            | Approve or decline deadline extensions                                                                                                                                   |
| `/admin/fulfilment`                                                            | Assign a verified vendor (coverage-first), then mark dispatched → delivered → confirmed; or start refunds                                                                |
| `/admin/vendors`                                                               | Register, verify, pause / resume; on-time and dispute rates                                                                                                              |
| `/admin/users`, `/admin/users/[id]`, `/admin/verification`                     | People moderation                                                                                                                                                        |
| `/admin/institutions`                                                          | Verify organisations or request information                                                                                                                              |
| `/admin/opportunities`                                                         | Tabs: overview (listing health + success measures), review queue, external listings (re-check/expire/remove), sources (pause/trust), reports, On Commonplace (unpublish) |
| `/admin/transactions`, `/admin/refunds`                                        | Finance: transactions; Raise-level refunds and refunded contributions                                                                                                    |
| `/admin/reports`, `/admin/disputes`, `/admin/support`                          | Safety queues                                                                                                                                                            |
| `/admin/categories`, `/admin/analytics`, `/admin/settings`, `/admin/audit-log` | Configuration, analytics, policy toggles, audit trail                                                                                                                    |

## Redirects (`next.config.ts`)

`/explore` → `/raises` · `/search` → `/discover` · `/creators` → `/discover?tab=people` · `/creators/:username` → `/u/:username` · `/grants` → `/opportunities?type=grant` · `/sponsorships` → `/opportunities?type=sponsorship` · `/following` → `/saved?tab=following` · `/admin/payouts` → `/admin/fulfilment`

## System

`not-found.tsx` (404), `error.tsx` (retry), `loading.tsx` (skeleton) at the root.
