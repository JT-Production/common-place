# Phase 1 & 2 setup (Opportunities Feed + social on Supabase)

The code is done. Everything below is a one-time setup step in Supabase or Vercel.

## 1. Run the SQL (Supabase → SQL Editor), in this order

| Order | File                                            | Notes                                                                                    |
| ----- | ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1     | `supabase/migrations/0002_phase0.sql`           | Skip if you already ran it. 0003 and 0004 need `is_admin()` from it.                     |
| 2     | `supabase/migrations/0003_opportunity_feed.sql` | Sources, listings, review queue, reports, saves, events, audit log.                      |
| 3     | `supabase/migrations/0004_social.sql`           | Follows, posts, likes, reposts, comments, bookmarks, notifications, `post-media` bucket. |

Paste each whole file and click **Run**. All three are safe to run again.

Then, optionally, add the starter sources: `supabase/seed/0001_sources.sql` (see "Starter sources" below).

Then check that you're an admin (needed for `/admin/opportunities`):

```sql
select id, username, role from public.profiles where role = 'admin';
-- if empty:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOU@EXAMPLE.COM');
```

## 2. Vercel environment variables (Production)

| Variable                    | Value                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`      | `https://commonplace-eight-inky.vercel.app`                                                             |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API keys → `service_role` (secret). **Never** prefix with `NEXT_PUBLIC_`. |
| `CRON_SECRET`               | Any long random string (e.g. `openssl rand -hex 32`).                                                   |
| `NEXT_PUBLIC_DEMO_MODE`     | **Not set** in Production.                                                                              |

Redeploy afterwards. In Supabase → Authentication → URL Configuration, set **Site URL** to
`https://commonplace-eight-inky.vercel.app` and add `https://commonplace-eight-inky.vercel.app/**` to **Redirect URLs**
(skip this if you already did it in Phase 0). `vercel.json` schedules the feed worker daily at 06:00 UTC
(the Hobby plan allows one run per day; admins can also press **Sync feeds now**).

## 3. Optional: hourly expiry with pg_cron

The daily worker already expires listings whose deadline has passed. For hourly expiry instead:
Database → Extensions → enable `pg_cron`, then run:

```sql
select cron.schedule('expire-listings', '5 * * * *', $$ select public.expire_listings(); $$);
```

## How it works

- **Ingestion.** Admin → Opportunities → **Sources** → _Add source_. For an RSS/Atom source, add its feed URL.
  The worker (`/api/feeds/sync`) adds each new item. Items from **trusted** sources publish at once
  (logged as auto-approved). Items from **probation** sources wait in the review queue. Items it has already
  seen are skipped, so admin decisions are never overwritten. Start new sources on probation, then promote them. Items without a feed go through **Add listing**.
- **Review.** Probation-source and manual listings stay hidden until an admin approves them. Any listing can be removed later. Every decision is written to `audit_logs` by a trigger.
- **Members.** "For you", saves (`saved_opportunities`), reports (sign-in required), and the click-through
  to the original page. Views, saves, outbound clicks and reports are recorded in `opportunity_events`.
  The admin **Overview** reads them via `feed_metrics()`.
- **Social.** Follows, posts with up to 4 images (`post-media/<user id>/…`), likes, reposts, comments,
  bookmarks and reports. Counters and notifications come from database triggers. The bell updates live
  through Supabase Realtime.
- **Demo mode** (`NEXT_PUBLIC_DEMO_MODE=true`) still uses the seeded mock data in the browser, unchanged.

## Starter sources

| Source                    | Feed                                                   | What it lists                                              | Permission                                                                        | Seeded as                    |
| ------------------------- | ------------------------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------- |
| We Work Remotely — Design | `weworkremotely.com/categories/remote-design-jobs.rss` | Remote design, video and motion jobs, worldwide (~35 live) | Explicit: "Anyone can use the feed… attribute the links back to We Work Remotely" | **trusted** (auto-publishes) |
| Opportunity Desk          | `opportunitydesk.org/feed/`                            | Global fellowships, grants, competitions, programmes       | No reuse terms published → ask                                                    | paused                       |
| Opportunities for Youth   | `opportunitiesforyouth.org/feed/`                      | Global scholarships, paid programmes, calls                | No reuse terms published → ask                                                    | paused                       |
| Scholars4Dev              | `scholars4dev.com/feed/`                               | International scholarships                                 | No reuse terms published → ask                                                    | paused                       |

All four feeds were checked and parse correctly. Considered but not added:

- **Himalayas.** Its terms allow display with attribution, but there is no category feed: the general feed is
  100 mostly non-creative jobs, and its terms require removing expired jobs. It's a good fit for a later API integration.
- **Call for Curators.** The feed's newest items are from 2021.

Other WWR category feeds (e.g. `remote-sales-and-marketing-jobs.rss`, ~400 items) work too, but they're noisy.
Add them on probation if you want them.

### Permission request (email template)

> Subject: Listing your opportunities on Commonplace (with links back to you)
>
> Hi, I run Commonplace (https://commonplace-eight-inky.vercel.app), a platform where creators find grants,
> programmes and paid work. We'd like to show the title and a short summary of new posts from your RSS feed,
> with a clear "Listed via <your site>" credit. Every item links straight to your original page, and we never
> copy full articles. Is that OK with you? We'll remove anything you ask, any time.

Save the reply (date and sender) in the source's permission basis before you resume it.

## Verify (done when…)

1. Add a feed source on probation → **Sync feeds now** → its items appear in **Review queue**.
2. Approve one → sign in as a normal member → it shows in Opportunities → save it → click **Apply on …**.
3. Admin **Overview** shows the view, save and outbound counts (the figures update about once a minute).
4. Two members: A follows B; B gets a notification. B posts; A sees it under **Following**. A comments;
   B is notified instantly.

## Testing the SQL locally

`npm i --no-save @electric-sql/pglite && node supabase/tests/pglite-rls.mjs` runs 0001–0004 twice in an
in-memory Postgres with Supabase stubs, then checks the RLS, counter, notification and storage rules.
