# Star Radar & Shareable Raises — setup and how it works

Migration: `supabase/migrations/0008_stars_sharing.sql`. Run it once in the Supabase **SQL editor** (it is safe to run again).

## 1. Setup

1. Open Supabase → SQL editor → New query, paste all of `0008_stars_sharing.sql`, then **Run**.
   - It also **backfills** stars from activity that already exists (profiles, portfolio, posts, comments, likes, follows, Raises, updates). Caps apply as if stars had always existed. No notifications are sent for the backfill.
2. On Vercel, set **`NEXT_PUBLIC_SITE_URL`** (e.g. `https://commonplace-eight-inky.vercel.app`, no trailing slash) and redeploy. Copied share links and link previews use it. Without it, links use whatever address the visitor is on.
3. Check it:
   - Open any public profile (`/u/<username>`). The **Star Radar** card appears below the profile header.
   - Sign in as an admin → **Admin → Star Radar** (`/admin/stars`).
   - Open a live Raise → **Share** → copy the link and open it in a private window.

Until 0008 is run, profiles just don't show the radar, and Raise visit stats stay empty. Nothing breaks.

## 2. Star Radar

**What it is:** a participation score shown on each profile. It is a simple running total with levels and a 5-axis radar (Profile & work, Posting, Community, Raises, Showing up). There are no leaderboards, seasons, redemption or rewards.

**What it is not:** stars say nothing about quality, trust or reach. They have no cash value and **never** affect Raise review, ranking or funding. The UI says this in "How stars work".

### How awarding works

- The **database is the source of truth.** Stars come from database triggers that run after an action is saved. The browser can't award stars; `star_events` and `star_totals` are not writable by clients.
- Every award is a row in `star_events` (user, activity, source key, points, time). A unique `(user, activity, source_key)` means one action can only ever earn once, even after being undone and redone.
- Caps (`daily_cap`, `weekly_cap`, `lifetime_cap`) are checked when the award is made.
- **Reversal:** deleting a post, comment, portfolio item or Raise update, unliking or unfollowing, or a Raise being removed reverses its stars. Content removed by admins through reports is deleted, so it's reversed the same way. Admins can also reverse any single award by hand, with a reason.
- Organisations, and suspended or restricted accounts, don't earn stars.
- Opening the app, refreshing, or leaving a tab open earns nothing. `star_heartbeat()` is sent at most once a minute, only while the tab is visible **and** the user clicked, tapped, typed or scrolled in the last minute. The server counts at most one active minute per call. It powers:
  - **Show up on a new day:** +1 a day;
  - **Active on 4 days in a week:** +5;
  - **10 active minutes:** +2 a day (optional; switch off in admin).

### Default rules (editable in Admin → Star Radar)

| Activity                                                      | Stars     | Caps                     |
| ------------------------------------------------------------- | --------- | ------------------------ |
| Complete profile (photo, headline, bio, interests, skills)    | 10        | once                     |
| Portfolio item (title + cover, link or 20+ char description)  | 5         | 3 a day, 20 total        |
| Post (photo or 40+ characters, not repeated text)             | 3         | 3 a day                  |
| Comment on someone else's post (12+ characters, not repeated) | 2         | 5 a day                  |
| Receiving a like or repost from someone else                  | 1         | 10 a day                 |
| Follow a creator or organisation                              | 1         | 5 a day, 50 total        |
| Raise approved and published (not rejected or duplicates)     | 25        | once per Raise, 2 a week |
| Raise update                                                  | 5         | 1 a day, 3 a week        |
| Show up on a new day / 4 days in a week / 10 active minutes   | 1 / 5 / 2 | once a day / week / day  |

Levels: Spark 0 · Glow 20 · Shine 60 · Bright 150 · Radiant 300 · Stellar 600 · Supernova 1000.

### Admin controls (no code change)

**Admin → Star Radar** lets you:

- change points, caps or switch any activity off (applies to new awards only);
- rename levels and change their thresholds;
- set how many stars fill each radar axis;
- see top earners over the last 24 hours, 7 or 30 days, to spot unusual activity.

**Admin → Users → (user)** shows that user's ledger, and lets you reverse a single award with a reason.

Every admin change is written to the audit log.

### Privacy

Everyone can see a member's level, total and radar. Only the member can see their own activity history (row-level security on `star_events`). The radar has a text equivalent for screen readers.

## 3. Shareable Raises

- **Stable link:** `/raises/<slug>`. Clients can't change the slug (it isn't in the update grant), so the link stays the same.
- **Where to share:**
  - When an admin approves a Raise, the creator's "Your Raise is live" notification opens `/my-raises/<id>?live=1`, which shows a **share panel** ("Your Raise is live"). Raises need review, so the create wizard only says a link is coming.
  - **Share** on the Raise page (everyone), and **Share Raise** in My Raises.
- **Share options:**
  - **Copy link** copies the clean canonical URL, with a fallback if the clipboard is blocked.
  - **Native share** sheet on phones that support it.
  - WhatsApp, X, Facebook, LinkedIn, Telegram and email links with a pre-filled message.
  - Instagram/TikTok don't accept links in posts, so the panel suggests the bio or story link sticker.
- **Preview card:** the Open Graph image shows the title, creator, cover and description. WebP/AVIF covers are converted with `sharp` so they render.
- **Not public:** draft, in-review, rejected, removed Raises, and Raises by suspended creators, show "This Raise isn't available" and reveal nothing about them.
- **No login to view.** Sign-in is only asked for actions that need an account (save, follow, contribute).

### Visit analytics (privacy-conscious)

- `raise_visits` stores one row per visitor per Raise per day: the day, the source, and a one-way hash. It has **no IP, user agent, user ID or name**.
- **Deduplication:** a random ID kept in the visitor's browser (no cookie) is sent with each visit. The database stores only `md5(raise + day + that ID)`. The hash can't be traced to a person, and the same visitor can't be linked across days or Raises.
- **Who can read the table:** nobody reads it directly, not even signed-in users. Creators and admins only get totals through `raise_visit_stats`.
- **What counts:** the creator's own visits are skipped. Copying a link is not counted.
- **Where the source comes from:**
  - Links shared through a channel button carry `?s=whatsapp` (etc.). It is removed from the address bar after it's read.
  - Otherwise the source comes from the referrer: search, social, other site, direct, or inside Commonplace.
- **Who sees it:** creators (and admins) see totals, the last 14 days and the top sources in **My Raises → (Raise)**. Contribution conversion will be added once payments go live (Phase 4).
